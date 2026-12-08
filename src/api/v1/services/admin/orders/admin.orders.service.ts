import Delivery from "@/api/v1/models/Delivery.model";
import Order, { IOrder } from "@/api/v1/models/Order.model";
import { IOrderPopulated } from "@/api/v1/types/order.details.type";
import { AggregatePaginateResult, PipelineStage, Types } from "mongoose";
import { OrderServiceImpl } from "../../order/order.service";
import OrderPaymentsService from "../../order/order.payments.service";
import { roundToDecimal, CustomError } from "../../../utils";
import { buildSearchFilter } from "../../../utils/search/search.filter.util";
import orderEmitter, { OrderEvents } from "@/api/v1/events/order/order.events";
import Driver from "@/api/v1/models/Driver.model";

class AdminOrderServiceImpl extends OrderServiceImpl {
  async getMetrics() {
    // little helpers to know start and end of the day
    const todayStart = new Date();
    todayStart.setHours(0, 0, 0, 0);

    const todayEnd = new Date();
    todayEnd.setHours(23, 59, 59, 999);

    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    const [liveOrders, completedToday, canceledToday, disputedOrders] =
      await Promise.all([
        // logic for getting live orders
        Order.countDocuments({
          status: { $nin: ["completed", "canceled"] },
          isDeleted: false,
        }),

        // logic for getting completed orders for the day
        Order.countDocuments({
          status: "completed",
          createdAt: { $gte: todayStart, $lte: todayEnd },
          isDeleted: false,
        }),

        // logic for getting canceled orders for the day
        Order.countDocuments({
          status: "canceled",
          createdAt: { $gte: todayStart, $lte: todayEnd },
          isDeleted: false,
        }),
        // TODO: logic for getting disputed orders
        () => 0, // disputedOrder()
      ]);

    return {
      liveOrders,
      completedToday,
      canceledToday,
      disputedOrders: 0,
    };
  }

  async getOrdersByStatus(params: {
    status?: string;
    page?: number;
    limit?: number;
    search?: string;
  }): Promise<AggregatePaginateResult<any>> {
    const { status, page = 1, limit = 10, search } = params;

    const statusMap: Record<string, string[] | undefined> = {
      awaiting: ["awaiting"],
      accepted: ["accepted"],
      ready: ["ready"],
      "in-transit": [
        "rider:accepted",
        "rider:at-vendor",
        "rider:picked-up-order",
        "rider:arrived",
      ],
      completed: ["completed"],
      canceled: ["canceled"],
    };

    // Resolve the statuses based on the tab or raw query value
    const statuses = status ? statusMap[status] : undefined;
    const match: any = { isDeleted: false };

    if (statuses) {
      match.status = { $in: statuses };
    } else if (status) {
      match.status = status;
    }

    const pipeline: PipelineStage[] = [
      { $match: match },
      {
        $lookup: {
          from: "outlets",
          localField: "outletId",
          foreignField: "_id",
          as: "outlet",
        },
      },
      { $unwind: { path: "$outlet", preserveNullAndEmptyArrays: true } },
      {
        $lookup: {
          from: "businesses",
          localField: "businessId",
          foreignField: "_id",
          as: "business",
        },
      },
      { $unwind: { path: "$business", preserveNullAndEmptyArrays: true } },
      {
        $addFields: {
          vendorName: {
            $ifNull: ["$business.name", "$outlet.name"],
          },
        },
      },
    ];

    const searchFilter = buildSearchFilter({ search }, [
      "orderId",
      "customer.name",
      "customer.phoneNumber",
      "vendorName",
    ]);

    if (searchFilter) {
      pipeline.push({ $match: searchFilter });
    }

    pipeline.push(
      {
        $project: {
          _id: 1,
          deliveryId: 1,
          orderId: 1,
          customer: "$customer.name",
          vendor: "$vendorName",
          value: "$total",
          status: 1,
          createdAt: 1,
        },
      },
      { $sort: { createdAt: -1, _id: -1 } },
    );

    // Create aggregation object
    const aggregation = Order.aggregate(pipeline as PipelineStage[]);

    // Use aggregatePaginate for pagination
    const options = { page, limit };

    const result = await Order.aggregatePaginate(aggregation, options);

    const orderIds = result.docs.map((doc: any) => doc._id).filter(Boolean);

    const deliveries =
      orderIds.length > 0
        ? await Delivery.find({ orderId: { $in: orderIds } })
            .populate({ path: "driverId", select: "fullname" })
            .select("orderId driverId")
            .lean<any>()
        : [];

    const riderMap = new Map<string, string | null>();
    deliveries.forEach((delivery: any) => {
      const key = delivery?.orderId?.toString?.();
      const driver = delivery?.driverId as any;
      if (!key) return;
      riderMap.set(key, driver?.fullname ?? null);
    });

    // Attach rider name when available, null otherwise
    result.docs = result.docs.map((doc: any) => ({
      ...doc,
      rider: riderMap.get(doc._id?.toString?.()) ?? null,
    }));
    return result;
  }

  async getOrderDetailsById(orderId: string) {
    const order = await Order.findById(orderId)
      .populate("outletId")
      .populate("transactionId")
      .lean<IOrderPopulated>();

    if (!order) return null;

    const outlet = order.outletId || null;
    const transaction = order.transactionId || null;

    /**
     * Timeline & ETA (mockable)
     */
    const isWalkIn = order.deliveryType === "walk-in";
    const uiSteps = isWalkIn
      ? ["awaiting", "accepted", "ready", "completed"]
      : [
          "awaiting",
          "accepted",
          "ready",
          "picked-up",
          "in-transit",
          "completed",
        ];

    // Helper to map DB status to UI step
    const getStepFromDbStatus = (s: string): string | null => {
      if (s === "awaiting") return "awaiting";
      if (s === "accepted") return "accepted";
      if (s === "ready") return "ready";
      if (s === "rider:picked-up-order") return "picked-up";
      if (s === "") return "in-transit";
      if (s === "completed") return "completed";
      return null;
    };

    const currentDbStatus: string = order.status;

    const rawTimeline = order.timeline || [];
    let latestTimelineStep: string | null = null;

    if (rawTimeline.length > 0) {
      // Find the latest timeline entry and map it to a UI step
      for (let i = rawTimeline.length - 1; i >= 0; i--) {
        const step = getStepFromDbStatus(rawTimeline[i].status);
        if (step) {
          latestTimelineStep = step;
          break;
        }
      }
    }

    let currentStep = getStepFromDbStatus(currentDbStatus) || "awaiting";
    if (latestTimelineStep) {
      const timelineStepIndex = uiSteps.indexOf(latestTimelineStep);
      const statusStepIndex = uiSteps.indexOf(currentStep);
      if (timelineStepIndex > statusStepIndex) {
        currentStep = latestTimelineStep;
      }
    }

    // Handle canceled case
    if (currentDbStatus === "canceled") {
      currentStep = "canceled";
    }

    const currentStepIndex = uiSteps.indexOf(currentStep);

    const baseETAminsForStep: Record<string, number> = {
      awaiting: 20,
      accepted: 15,
      ready: 5,
      "picked-up": 10,
      "in-transit": 12,
      completed: 0,
    };

    const baseETAmin = baseETAminsForStep[currentStep] ?? 10;
    const etaMs = baseETAmin * 60 * 1000;

    const lastTimelineEntry =
      Array.isArray(order.timeline) && order.timeline.length
        ? order.timeline[order.timeline.length - 1]
        : null;
    let remainingMs = etaMs;
    if (lastTimelineEntry?.timestamp) {
      const lastTs = new Date(lastTimelineEntry.timestamp).getTime();
      const elapsed = Date.now() - lastTs;
      remainingMs = Math.max(0, etaMs - elapsed);
    }

    const timelineUI: any[] = [];

    if (currentDbStatus !== "canceled") {
      // Create a map of step -> valid entry
      const stepMap = new Map<string, any>();

      for (const entry of rawTimeline) {
        const step = getStepFromDbStatus(entry.status);
        if (step) {
          if (!stepMap.has(step)) {
            stepMap.set(step, {
              status: step,
              dbStatus: entry.status,
              timestamp: entry.timestamp,
            });
          }
        }
      }
      if (!stepMap.has("in-transit") && stepMap.has("picked-up")) {
        const pickedUp = stepMap.get("picked-up");
        let pickedUpTs = new Date(pickedUp.timestamp).getTime();
        if (Number.isNaN(pickedUpTs)) pickedUpTs = Date.now();
        stepMap.set("in-transit", {
          status: "in-transit",
          dbStatus: pickedUp.dbStatus,
          timestamp: new Date(pickedUpTs + 2 * 60 * 1000).toISOString(),
        });
      }

      // Build the linear list
      for (const step of uiSteps) {
        if (stepMap.has(step)) {
          timelineUI.push(stepMap.get(step));
        }
      }

      // this prevents "rider:dropped-off-order" from shadowing the final "completed" state if both exist.
      // const hasCompletedInUI = timelineUI.some(
      //   (t) => t.dbStatus === "completed",
      // );
      // if (!hasCompletedInUI) {
      //   const completedEntry = rawTimeline.find(
      //     (t: any) => t.status === "completed",
      //   );
      //   if (completedEntry) {
      //     timelineUI.push({
      //       status: "completed",
      //       dbStatus: "completed",
      //       timestamp: completedEntry.timestamp,
      //     });
      //   }
      // }
    }

    const progress =
      currentDbStatus !== "canceled"
        ? {
            steps: uiSteps.map((s, idx) => ({
              step: s,
              index: idx,
              completed:
                currentDbStatus === "completed"
                  ? true
                  : idx <= currentStepIndex,
            })),
            currentStep,
            currentStepIndex,
            etaMs,
            remainingMs,
            timeline: timelineUI,
          }
        : null;

    /**
     * Order Summary
     */
    const orderSummary = {
      _id: order._id,
      orderId: order.orderId,
      status: currentDbStatus,
      orderDateTime: order.createdAt,
      value: order.total ?? order.payment?.amount ?? 0,
      paymentMethod: order.payment?.method ?? transaction?.provider ?? "N/A",
      deliveryType: order.deliveryType ?? "delivery",
      cancelationReason: "No reason provided",
      ...(order.deliveryType === "delivery" && {
        deliveryId: order.deliveryId,
      }),
      code: order.deliveryCode,
    };

    /**
     * 🔸 Extra field for cancelled
     */
    if (currentDbStatus === "canceled") {
      orderSummary.cancelationReason =
        order.cancelationReason ?? "No reason provided";
    }

    /**
     * Refund details (for cancelled)
     */
    const refundDetails =
      currentDbStatus === "canceled"
        ? {
            refundInitiated: order.userRefunded, // order.status === "canceled" ? false : true,
            refundMethod: order.userRefunded ? order.payment?.method : "N/A",
            refundDate: order.userRefunded
              ? order?.userRefundedAt || order.updatedAt
              : "N/A",
          }
        : null;

    /**
     * Contact Details
     */
    const contactDetails = {
      name: order.customer?.name ?? "N/A",
      phone: order.customer?.phoneNumber ?? "N/A",
      deliveryAddress: order.dropoff?.address ?? order.pickup?.address ?? "N/A",
    };

    /**
     * Items Purchased
     */
    const items = order.items ?? [];

    // const itemsTotal =
    //   order.total ??
    //   items.reduce(
    //     (s: number, i: any) =>
    //       s + (i.subtotal ?? (i.price ?? 0) * (i.quantity ?? 0)),
    //     0,
    //   );

    const itemsPurchased = {
      rows: items,
      // total: itemsTotal,
      total: order.total,
      currency: order.payment?.currency ?? "NGN",
    };

    /**
     * Vendor Details (Outlet Only)
     */
    let pastOrdersFulfilled = 0;
    if (outlet?._id) {
      pastOrdersFulfilled = await Order.countDocuments({
        outletId: outlet._id,
        status: "completed",
      });
    }

    const vendorDetails = {
      vendorId: outlet?._id ?? null,
      vendorName: outlet?.name ?? "N/A",
      location: outlet?.location?.address ?? "N/A",
      contact: outlet?.phone ?? "N/A",
      pastOrdersFulfilled,
      rating: outlet?._id ? roundToDecimal(outlet?.averageRating ?? 0) : null,
    };

    /**
     * Rider Details (via Delivery system)
     * Before a rider picks up, system responds with "No Rider assigned" and null fields; once a rider accepts, we are attaching their details to the response object.
     */
    const hasDeliveryId = !!order.deliveryId;

    const buildDeliveryPipeline = (
      match: Record<string, any>,
    ): PipelineStage[] => [
      { $match: { ...match, cancelled: false } },
      { $limit: 1 },
      {
        $lookup: {
          from: "drivers",
          localField: "driverId",
          foreignField: "_id",
          as: "driver",
          pipeline: [
            {
              $lookup: {
                from: "vehicles",
                let: { driverId: "$_id" },
                pipeline: [
                  { $match: { $expr: { $eq: ["$driverId", "$$driverId"] } } },
                  { $sort: { primary: -1, createdAt: -1 } },
                  { $limit: 1 },
                  {
                    $project: {
                      vehicleModel: 1,
                      vehicleType: 1,
                      plateNumber: 1,
                    },
                  },
                ],
                as: "currentVehicle",
              },
            },
            {
              $addFields: {
                currentVehicle: { $arrayElemAt: ["$currentVehicle", 0] },
                roundedRating: {
                  $cond: [
                    {
                      $and: [
                        { $ne: ["$averageRating", null] },
                        { $isNumber: "$averageRating" },
                      ],
                    },
                    { $round: ["$averageRating", 1] },
                    null,
                  ],
                },
              },
            },
            {
              $project: {
                fullname: 1,
                phone: 1,
                driverType: 1,
                roundedRating: 1,
                currentVehicle: 1,
              },
            },
          ],
        },
      },
      { $unwind: { path: "$driver", preserveNullAndEmptyArrays: true } },
      { $limit: 1 },
    ];

    const deliveryAgg = await Delivery.aggregate(
      buildDeliveryPipeline(
        hasDeliveryId
          ? {
              _id: order.deliveryId,
              cancelled: false,
            }
          : {
              orderId: order._id as any,
              cancelled: false,
            },
      ),
    );

    let delivery = deliveryAgg[0] as any;

    if (!delivery && hasDeliveryId) {
      const fallbackAgg = await Delivery.aggregate(
        buildDeliveryPipeline({
          orderId: order._id as any,
          cancelled: false,
        }),
      );

      delivery = fallbackAgg[0] as any;
    }

    const driver = delivery?.driver;
    const vehicle = driver?.currentVehicle;

    const riderDetails = {
      assigned: !!driver,
      name: driver?.fullname ?? "No Rider assigned",
      riderId: driver?._id?.toString?.() ?? null,
      contact: driver?.phone ?? null,
      ride:
        vehicle?.vehicleModel ??
        vehicle?.vehicleType ??
        driver?.driverType ??
        null,
      plateNo: vehicle?.plateNumber ?? null,
      rating: driver?.roundedRating ?? null,
      note: driver ? null : "No rider assigned yet",
    };

    /**
     * Locations
     */
    const locations =
      order.status === "canceled"
        ? null
        : {
            pickup: outlet?.location ?? (order.pickup ? order.pickup : null),
            dropoff: order.dropoff ?? null,
          };

    const result = {
      ...(progress ? { timeline: progress } : {}),
      orderSummary,
      contactDetails,
      itemsPurchased,
      vendorDetails,
      riderDetails,
      ...(locations ? { locations } : {}),
      ...(refundDetails ? { refundDetails } : {}),
      // raw: order, // I included raw order document to help with debugging
    };

    return result;
  }

  async refundOrder(orderId: string) {
    const order = await Order.findById(orderId);

    if (!order) {
      throw new CustomError("Order not found", 404);
    }

    const allowedStatuses = ["awaiting", "canceled"];
    if (!allowedStatuses.includes(order.status)) {
      throw new CustomError(
        "Only orders with 'awaiting' status can be refunded",
        400,
      );
    }

    if (order.userRefunded) {
      throw new CustomError("Order has already been refunded", 400);
    }

    // // Mark as canceled
    // order.status = "canceled";
    // order.canceledBy = "admin";
    // order.cancelationReason = "Admin initiated refund";
    // await order.save();

    // Process refund
    await OrderPaymentsService.processUserRefund(order);

    return { message: "Order refunded successfully" };
  }

  async cancelOrderByAdmin(
    adminId: string,
    orderId: string,
    params: {
      cancelationReason?: string;
    },
  ) {
    const order = await Order.findById(orderId);

    if (!order) throw new CustomError("Order not found", 404);
    const statuses = ["completed", "canceled"];

    if (statuses.includes(order.status))
      throw new CustomError("You cannot cancel this order", 406);

    // We set the status to 'canceled', add canceledBy & cancelationReason
    const updatedOrder = await Order.findOneAndUpdate(
      { _id: orderId },
      {
        status: "canceled",
        canceledBy: "admin",
        cancelationReason: params.cancelationReason,
        canceledById: adminId,
      },
      { new: true },
    );

    orderEmitter.emit(OrderEvents.ORDER_CANCELED_BY_ADMIN, updatedOrder);

    return this.getOrderDetailsById(orderId.toString());
  }

  async cancelDelivery(orderId: string, deliveryId: string) {
    const delivery = await Delivery.findOne({ _id: deliveryId, orderId });
    const order = await Order.findById(orderId);

    if (!delivery) {
      throw new CustomError("Delivery not found", 404);
    }

    if (delivery.cancelled === true) {
      throw new CustomError("Delivery has already been canceled", 400);
    }

    if (!delivery.orderId) {
      throw new CustomError("Delivery missing orderId", 500);
    }

    // if (
    //   order?.status === "completed" ||
    //   order?.status === "canceled" ||
    //   order?.status === "rider:picked-up-order"
    // ) {
    //   throw new CustomError("Delivery cannot be canceled", 400);
    // }

    if (
      delivery.timeline?.some((t: any) =>
        ["cancelled", "completed"].includes(t.status),
      )
    ) {
      throw new CustomError("Delivery cannot be canceled", 400);
    }

    delivery.cancelled = true;
    delivery.cancelledBy = "admin";

    orderEmitter.emit(OrderEvents.CANCEL_ONGOING_DELIVERY, order, "admin");
    // await delivery.save();

    const driver = await Driver.findOne(delivery.driverId);
    if (delivery.orderId) {
      orderEmitter.emit(
        OrderEvents.ORDER_CANCELED_BY_RIDER,
        delivery.orderId,
        delivery,
        driver,
        true,
      );
    }

    // return delivery
    return this.getOrderDetailsById(delivery.orderId.toString());
  }

  async completeOrderByAdmin(
    orderId: string,
    params: {
      code?: string;
    },
  ) {
    const order = await Order.findById(orderId).select(
      "status deliveryCode deliveryType deliveryId timeline",
    );

    if (!order) throw new CustomError("Order not found", 404);

    if (order.status) {
      const notAllowedStatuses = ["cancel", "completed"];

      if (notAllowedStatuses.includes(order.status))
        throw new CustomError("You cannot perform this action!", 406);
    }

    const meta: any = {};
    if (order.deliveryType === "delivery") {
      let isDeliveryActive = false;
      if (order.deliveryId) {
        let delivery = await Delivery.findById(order.deliveryId);
        // .select(
        //   "cancelled completed rideStartedTimestamp parcelPickedUpTimestamp driverId",
        // );
        if (delivery && !delivery.cancelled) {
          isDeliveryActive = true;

          if (!delivery.completed) {
            const now = new Date();
            delivery = await Delivery.findByIdAndUpdate(
              order.deliveryId,
              {
                rideStarted: true,
                rideStartedTimestamp: delivery.rideStartedTimestamp || now,
                parcelPickedUp: true,
                parcelPickedUpTimestamp:
                  delivery.parcelPickedUpTimestamp || now,
                parcelDelivered: true,
                parcelDeliveredTimestamp: now,
                completed: true,
              },
              {
                new: true,
              },
            );
          }
        }

        meta.delivery = delivery;
      }

      if (!isDeliveryActive) {
        throw new CustomError(
          "For this order to be completed make sure a rider is assigned",
          406,
        );
      }
    }

    if (order.deliveryCode !== params?.code) {
      throw new CustomError("Invalid Order Code", 406);
    }

    const existingStatuses = (order.timeline || []).map((t: any) => t.status);
    let targetStatuses = ["accepted", "ready"];

    if (order.deliveryType === "delivery") {
      targetStatuses = [
        ...targetStatuses,
        "rider:accepted",
        "rider:at-vendor",
        "rider:picked-up-order",
        "rider:in-transit",
        "rider:dropped-off-order",
      ];
    }

    // targetStatuses.push("completed");

    const missingStatuses = targetStatuses.filter(
      (s) => !existingStatuses.includes(s),
    );

    if (missingStatuses.length > 0) {
      await this.updateOrderTimelines(orderId, missingStatuses);
    }

    const updatedOrder = await Order.findByIdAndUpdate(
      orderId,
      {
        status: "completed",
      },
      { new: true },
    );

    if (updatedOrder) {
      orderEmitter.emit(
        OrderEvents.ORDER_COMPLETED,
        updatedOrder,
        "admin",
        meta,
      );
    }

    return this.getOrderDetailsById(orderId.toString());
  }
}

const AdminOrderService = new AdminOrderServiceImpl();
export default AdminOrderService;
