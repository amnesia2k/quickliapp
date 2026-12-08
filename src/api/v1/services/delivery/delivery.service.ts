import { Types } from "mongoose";
import Delivery, { IDelivery } from "@/api/v1/models/Delivery.model";
import { CustomError, getInitialName, getTimestamp } from "../../utils";
import UserService from "../users/user.service";
import orderEmitter, { OrderEvents } from "../../events/order/order.events";
import FcmService from "../fcm/fcm.service";
import Order from "../../models/Order.model";
import aggregatePaginate from "mongoose-aggregate-paginate-v2";
import Outlet from "@/api/v1/models/Outlet.model";
import EstimateService from "../estimate/estimate.service";
import { ILocation } from "../../models/User.model";
import { DriverLocation } from "../../models/DriverLocation.model";
import DriverLocationService from "../drivers/drivers.location.service";
import { isProd } from "../../constants";
import logger from "../../utils/logger/logger.util";

/**
 * Delivery Service using mongoose (method names reflect actions, like riderequests).
 */
class DeliveryServiceImpl {
  /**
   * Create a new delivery.
   */
  async create(data: Partial<IDelivery>) {
    // Default any required model conversions/data preparation here
    const delivery = await Delivery.create({
      ...data,
      ref: data.ref || undefined,
      createdAt: data.createdAt || new Date(),
    });
    // Set ref last 6 chars if not provided
    if (!delivery.ref && delivery._id) {
      delivery.ref = delivery._id.toString().slice(-6);
      await delivery.save();
    }
    return delivery;
  }

  /**
   * Get all deliveries.
   */
  async getAll(
    driverId: string,
    params: {
      state?: string;
      page?: number;
      limit?: number;
      sort?: "asc" | "desc";
    },
  ) {
    let query = {};

    if (params.state === "active") {
      query["parcelDelivered"] = false;
      query["cancelled"] = false;
    } else if (params.state === "completed") {
      query = {
        $or: [
          {
            parcelDelivered: true,
          },
          {
            cancelled: true,
          },
        ],
      };
    }

    const filterStages: any[] = [
      {
        $match: {
          driverId: new Types.ObjectId(driverId),
          ...query,
        },
      },
    ];

    // Lookup user info (fullname, phone) using userId
    filterStages.push({
      $lookup: {
        from: "users",
        localField: "userId",
        foreignField: "_id",
        as: "user",
        pipeline: [
          {
            $project: {
              fullname: 1,
              phone: 1,
              profilePicture: { $ifNull: ["$profilePicture", null] },
            },
          },
        ],
      },
    });
    filterStages.push({
      $unwind: {
        path: "$user",
        preserveNullAndEmptyArrays: true,
      },
    });

    // Lookup order to get outletId
    filterStages.push({
      $lookup: {
        from: "orders",
        localField: "orderId",
        foreignField: "_id",
        as: "order",
        pipeline: [
          {
            $project: {
              outletId: 1,
              items: 1,
            },
          },
        ],
      },
    });
    filterStages.push({
      $unwind: {
        path: "$order",
        preserveNullAndEmptyArrays: true,
      },
    });

    // Lookup outlet info (name, phone) using outletId from order
    filterStages.push({
      $lookup: {
        from: "outlets",
        localField: "order.outletId",
        foreignField: "_id",
        as: "outlet",
        pipeline: [
          {
            $project: {
              name: 1,
              phone: 1,
            },
          },
        ],
      },
    });
    filterStages.push({
      $unwind: {
        path: "$outlet",
        preserveNullAndEmptyArrays: true,
      },
    });

    const page = params.page ? Number(params.page) : 1;
    const limit = params.limit ? Number(params.limit) : 20;
    const sort = params.sort === "asc" ? { createdAt: 1 } : { createdAt: -1 };

    const pipeline = Delivery.aggregate(filterStages);
    const deliveries = await Delivery.aggregatePaginate(pipeline, {
      page,
      limit,
      sort,
    });

    return deliveries;
  }

  /**
   * Get a delivery by its MongoDB _id.
   */
  async getById(id: string) {
    return Delivery.findById(id);
  }

  async getByIdExtended(id: string) {
    const delivery = await Delivery.findById(id)
      .populate(["user", "order"])
      .lean();

    if (delivery?.orderId && delivery?.order?.outletId) {
      const outlet = await Outlet.findById(delivery.order.outletId)
        .select("name phone")
        .lean();

      delivery.outlet = outlet;
    }

    return delivery;
  }

  /**
   * Update a delivery by its id.
   */
  async update(id: string, updates: Partial<Omit<IDelivery, "id" | "_id">>) {
    return Delivery.findByIdAndUpdate(id, updates, { new: true });
  }

  // /**
  //  * Find a current (non-delivered, non-cancelled) delivery for a user.
  //  */
  // async getOnRideForUser(userId: string) {
  //   return Delivery.findOne({
  //     userId: new Types.ObjectId(userId),
  //     parcelDelivered: false,
  //     cancelled: false,
  //   });
  // }

  /**
   * Find a current (non-delivered, non-cancelled) delivery for a driver.
   */
  async getOnRideForDriver(driverId: string) {
    return Delivery.findOne({
      driverId: new Types.ObjectId(driverId),
      parcelDelivered: false,
      cancelled: false,
    });
  }

  /**
   * Find a current (non-delivered, non-cancelled) delivery for an order.
   * Useful to prevent duplicate active deliveries for the same order.
   */
  async getActiveDeliveryForOrder(orderId: string | Types.ObjectId) {
    return Delivery.findOne({
      orderId: new Types.ObjectId(orderId),
      parcelDelivered: false,
      cancelled: false,
    });
  }

  async getActiveDelivery(deliveryId: string | Types.ObjectId) {
    return Delivery.findOne({
      _id: new Types.ObjectId(deliveryId),
      parcelDelivered: false,
      cancelled: false,
    });
  }

  // CORE LOGIC
  async validateDeliveryOperation(id: string) {
    const delivery = await DeliveryService.getById(id);
    if (!delivery) {
      throw new CustomError("Delivery not found", 404);
    }

    if (delivery?.cancelled) {
      throw new CustomError("Cannot Perform any update on this Delivery!", 406);
    }

    return delivery;
  }

  /**
   * Mark ride as started.
   */
  async driverRideStart(
    delivery: IDelivery,
  ): Promise<{ delivery: any; message: string }> {
    if (delivery.rideStarted) {
      return { delivery: delivery, message: "Ride has started earlier!" };
    }

    const updatedDelivery = await this.update(delivery.id, {
      rideStarted: true,
      rideStartedTimestamp: getTimestamp(),
    });

    delivery = {
      ...(delivery.toObject ? delivery.toObject() : delivery),
      ...(updatedDelivery?.toObject?.() ?? updatedDelivery),
    };

    if (delivery.orderId) {
      orderEmitter.emit(
        OrderEvents.RIDER_AT_VENDOR,
        delivery.orderId,
        delivery,
      );
      // setup pending payment
    }

    return { delivery, message: "Delivery updated successfully" };
  }

  isRiderWithinRange(riderLocation: ILocation, destinationLocation: ILocation) {
    const distance = EstimateService.calculateDistanceKm3(
      riderLocation,
      destinationLocation,
    );
    logger.info({ distance, riderLocation, destinationLocation });
    return distance <= (isProd ? 3 : 3); //(within 3km)
  }

  /**
   * Mark parcel as picked up by driver, notification & payment event emission.
   * All payment events are commented out as requested.
   */
  async driverParcelPickup({
    delivery,
    driver,
    location,
  }: {
    delivery: any;
    driver: any;
    location: Partial<ILocation>;
  }): Promise<{ delivery: any; message: string }> {
    if (delivery.parcelPickedUp) {
      return {
        delivery,
        message: "Parcel has been picked up earlier!",
      };
    }

    const driverLocation =
      location?.lat !== undefined
        ? location
        : await DriverLocationService.getLocation(driver._id);

    // const driverLocation = await DriverLocationService.getLocation(driver._id);

    logger.info({
      location,
      foundLocation: driverLocation,
    });

    const riderLocation = driverLocation || driver.location;
    const destinationLocation = delivery.pickup;

    // console.log({ riderLocation, destinationLocation });
    if (!this.isRiderWithinRange(riderLocation, destinationLocation)) {
      throw new CustomError("You are not at the pickup location yet?", 400);
    }

    const updatedDelivery = await this.update(delivery.id, {
      parcelPickedUp: true,
      parcelPickedUpTimestamp: getTimestamp(),
    });

    // Merge updated into original delivery so all properties/virtuals present
    delivery = {
      ...(delivery.toObject ? delivery.toObject() : delivery),
      ...(updatedDelivery?.toObject?.() ?? updatedDelivery),
    };

    if (delivery.orderId) {
      orderEmitter.emit(
        OrderEvents.RIDER_PICKUP_ORDER,
        delivery.orderId,
        delivery,
      );
    } else {
      // Native ride - send FCM notification
      const userId = delivery.userId!;
      const user = await UserService.getUserById(userId);
      const data = {
        event: "ride/parcel-picked-up",
        data: JSON.stringify({ delivery }),
      };

      const token = user?.fcmToken;

      const rideType = delivery.rideType;
      // Notification to user via FCM
      if (token) {
        try {
          const notification =
            rideType === "ride"
              ? {
                  title: `${getInitialName(driver.fullname)} has picked you up`,
                  body: `Enjoy your ride! 🚗`,
                }
              : {
                  title: `${getInitialName(
                    driver.fullname,
                  )} has picked up your parcel`,
                  body: `Your driver is on the way to deliver your parcel 😇`,
                };

          await FcmService.send({
            token,
            notification,
            data,
          });
        } catch (error) {
          // Log error if notification fails
          // console.log('[driverParcelPickup]', error);
        }
      }
    }

    // Commented out payment events as requested
    // if ((delivery.paymentMethod)?.toLocaleLowerCase() === "cash") {
    //   paymentEvents.emit(PaymentEvent.RIDE_CASH_PAYMENT, {
    //     driver,
    //     delivery,
    //   });
    // } else if ((delivery.paymentMethod)?.toLocaleLowerCase() === "wallet") {
    //   paymentEvents.emit(PaymentEvent.RIDE_WALLET_PAYMENT_WITHHOLD, {
    //     user,
    //     driver,
    //     delivery,
    //   });
    // }

    return { delivery, message: "Delivery updated successfully" };
  }

  /**
   * Mark parcel as dropped off (delivered).
   * All payment events are commented out as requested.
   */
  async driverParcelDropoff({
    delivery,
    driver,
    code,
  }: {
    delivery: any;
    driver: any;
    code: string;
  }): Promise<{ delivery: any; message: string }> {
    if (delivery.parcelDelivered) {
      return {
        delivery,
        message: "Parcel has been delivered earlier!",
      };
    }

    if (delivery.orderId) {
      if (!code) {
        throw new Error("Delivery code is required");
      }
      const order = await Order.findById(delivery.orderId);
      if (!order) {
        throw new Error("Order not found");
      }
      if (order.deliveryCode !== code) {
        throw new Error("Invalid delivery code");
      }
    }

    const updatedDelivery = await this.update(delivery.id, {
      parcelDelivered: true,
      parcelDeliveredTimestamp: getTimestamp(),
      completed: true,
    });

    // Merge updated into original delivery
    delivery = {
      ...(delivery.toObject ? delivery.toObject() : delivery),
      ...(updatedDelivery?.toObject?.() ?? updatedDelivery),
    };

    if (delivery.orderId) {
      orderEmitter.emit(
        OrderEvents.RIDER_DROPPED_OFF_ORDER,
        delivery.orderId,
        delivery,
      );
    } else {
      const userId = delivery.userId;
      const user = await UserService.getUserById(userId);
      const data = {
        event: "ride/parcel-drop-off",
        data: JSON.stringify({ delivery }),
      };

      const token = user?.fcmToken;
      const rideType = delivery.rideType;

      if (token) {
        try {
          const notification =
            rideType === "ride"
              ? {
                  title: `${getInitialName(
                    driver.fullname,
                  )} Just Dropped you off`,
                  body: `You have reached your destination, Please rate our service 🚗`,
                }
              : {
                  title: `${getInitialName(
                    driver.fullname,
                  )} Just Dropped off your Parcel`,
                  body: `Your Parcel has been Delivered, Please rate our service 😇`,
                };

          await FcmService.send({
            token,
            notification,
            data,
          });
        } catch (error) {
          // console.log('[driverParcelDropoff]', error);
        }
      }
    }
    // Commented out payment events as requested
    // setup pending payment

    return { delivery, message: "Delivery updated successfully" };
  }

  /**
   * Cancel a delivery by driver.
   * Payment events are commented out as per request.
   */
  async cancelRide({
    delivery,
    driver,
  }: {
    delivery: any;
    driver: any;
  }): Promise<{ delivery: any; message: string }> {
    if (delivery.cancelled) {
      return {
        delivery,
        message: "Parcel has been Cancelled earlier!",
      };
    }
    if (delivery.parcelPickedUp) {
      return {
        delivery,
        message: "This delivery cant be cancelled!",
      };
    }

    const updatedDelivery = await this.update(delivery.id, {
      cancelled: true,
      cancelledBy: "driver",
    });

    // Merge updated into original delivery
    delivery = {
      ...(delivery.toObject ? delivery.toObject() : delivery),
      ...(updatedDelivery?.toObject?.() ?? updatedDelivery),
    };

    if (delivery.orderId) {
      orderEmitter.emit(
        OrderEvents.ORDER_CANCELED_BY_RIDER,
        delivery.orderId,
        delivery,
        driver,
      );
    } else {
      const userId = delivery.userId;
      const user = await UserService.getUserById(userId);
      const data = {
        event: "ride/cancelled",
        data: JSON.stringify({ delivery }),
      };

      const token = user?.fcmToken;

      if (token) {
        try {
          await FcmService.send({
            token,
            notification: {
              title: `Your ride has been cancelled`,
            },
            data,
          });
        } catch (error) {
          // console.log('[cancelRide]', error);
        }
      }
    }

    // Commented out payment logic as per instructions
    /*
      // not needed since, payment will not be withheld till pickup
      // reverse funds back to the user. if the payments was withheld
      // if (
      //   (delivery.paymentMethod)?.toLocaleLowerCase() === "wallet" &&
      //   delivery.paymentWithheld
      // ) {
      //   paymentEvents.emit(PaymentEvent.RIDE_WALLET_PAYMENT_RELEASE, {
      //     user,
      //     delivery,
      //   });
      // }
    */

    return { delivery, message: "Delivery updated successfully" };
  }
}

const DeliveryService = new DeliveryServiceImpl();
export default DeliveryService;
