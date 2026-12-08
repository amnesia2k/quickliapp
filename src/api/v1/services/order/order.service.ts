import Order, { IOrder } from "@/api/v1/models/Order.model";
import { ObjectId } from "mongoose";
import productService from "../products/products.service";
import mongoose from "mongoose";
import { ICart } from "../../models/Cart.model";
import Product from "../../models/Product.model";
import Outlet from "../../models/Outlet.model";
import User from "../../models/User.model";
import Business from "../../models/Business.model";
import Vendor from "../../models/Vendor.model";
import emailEmitter, { EmailEvents } from "../../events/email/email.event";
import { ICartExtended } from "../cart/cart.service";
import { buildSearchFilter } from "../../utils/search/search.filter.util";
import { CustomError, sanitizeForm } from "../../utils";
import rideRequestEmitter, {
  RideRequestEvents,
} from "../../events/riderequest/riderequest.event";
import SocketServer from "../../app/sockets";
import FcmService from "../fcm/fcm.service";
import orderEmitter, { OrderEvents } from "../../events/order/order.events";
import EstimateService, {
  EstimateResponse,
} from "../estimate/estimate.service";
import Checkout from "../../models/Checkout.model";
import Delivery from "../../models/Delivery.model";
import Driver from "../../models/Driver.model";
import DeliveryService from "../delivery/delivery.service";
import logger from "../../utils/logger/logger.util";
import { randomBytes } from "crypto";

/**
 * DTOs
 */
export interface CreateOrderDto {
  userId?: ObjectId | string;
  customer: {
    name: string;
    phoneNumber: string;
  };
  businessId: ObjectId;
  outletId: ObjectId;
  deliveryType: "walk-in" | "delivery";
  payment: {
    status: "successful" | "failed" | "pending";
    method: "wallet" | "online" | "cash";
    channel: "card" | "bank_transfer" | "bank" | "ussd";
    amount: number;
    currency: string;
  };
  pickup?: {
    lat?: number;
    lng?: number;
    address?: string;
    city?: string;
    state?: string;
    country?: string;
    placeId?: string;
  };
  dropoff?: {
    lat?: number;
    lng?: number;
    address?: string;
    city?: string;
    state?: string;
    country?: string;
    placeId?: string;
  };
  transactionId?: ObjectId;
  items: IOrder["items"];
  total: number;

  couponDiscount?: number;
  itemDiscount?: number;
  appliedCoupons?: string[];

  meta: IOrder["meta"];
}

export interface UpdateOrderDto {
  customer?: { name?: string; phoneNumber?: string };
  businessId?: ObjectId;
  outletId?: ObjectId;
  deliveryType?: "walk-in" | "delivery";

  payment?: {
    status?: "successful" | "failed" | "pending";
    method?: "online" | "cash";
    amount?: number;
    currency?: string;
  };
  transactionId?: ObjectId;
  status?: IOrder["status"];
  items?: IOrder["items"];
  total?: number;

  deliveryId?: ObjectId | string;
}

export interface UpdateOrderStatusDto {
  status: IOrder["status"];
}

export class OrderServiceImpl {
  // public generateOrderId2(): string {
  //   const letters = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";
  //   const alpha =
  //     letters.charAt(Math.floor(Math.random() * letters.length)) +
  //     letters.charAt(Math.floor(Math.random() * letters.length));
  //   const numeric = Math.floor(100000 + Math.random() * 900000);
  //   return `${alpha}${numeric}`;
  // }

  _counter = 0;
  _lastMs = 0;

  private _generateOrderId3(): string {
    console.log(this._counter, this._lastMs);
    const now = Date.now();
    this._counter =
      now !== this._lastMs ? ((this._lastMs = now), 0) : ++this._counter;
    const b = randomBytes(4);
    const L = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";
    const part1 = `${L[b[0] % 26]}${b[1] % 10}${L[b[2] % 26]}${b[3] % 10}`;
    const part2 = `${L[(this._counter + b[0]) % 26]}${b[1] % 10}${(b[2] % 90) + 10}`;
    return `${part1}-${part2}`;
  }

  public generateOrderId(): string {
    return this._generateOrderId3();
  }

  // public generateOrderId(prefix: "ORDER" | "QUICK" = "ORDER"): string {
  //   // Use prefix + Date.now for date/context then append a long random numeric
  //   const randomNum = (Math.random() * 1e8) | 0; // 8 digits
  //   return prefix + Date.now() + randomNum;
  // }

  public generateDeliveryCode(): string {
    return Math.floor(100000 + Math.random() * 900000).toString();
  }

  async createOrder(data: CreateOrderDto): Promise<IOrder> {
    // const outlet = data.outletId
    //   ? await Outlet.findById(data.outletId).select("email name businessId")
    //   : null;

    // const business =
    //   data.businessId &&
    //   (await Business.findById(data.businessId).select("name email ownerId"));

    // const vendor =
    //   business?.ownerId &&
    //   (await Vendor.findById(business.ownerId).select("fullname email"));

    const enrichedItems = await Promise.all(
      data.items.map(async (item) => {
        const product = item;

        // await productService.getProductById(
        //   item.productId as any,
        // );
        return {
          ...item,
          name: product?.name || item.name,
          slug: product?.slug,
          categoryId: product?.categoryId,
          images: product?.images || [],
          currency: product?.currency || item.currency,
          discount: product?.discount || item.discount,
          productType: product?.productType || item.productType,
        };
      }),
    );

    const orderId = this.generateOrderId();
    const order = await Order.create({
      orderId,
      deliveryCode: this.generateDeliveryCode(),
      ...data,
      items: enrichedItems,
      status: "awaiting",
    });

    orderEmitter.emit(OrderEvents.ORDER_CREATED, order);

    return order;
  }

  /**
   * Create orders from a list of carts.
   * Each cart will be converted into a separate order.
   * @param params Object containing userId, carts, payment, transactionId, status, etc.
   * @returns Array of created orders
   */
  async createOrdersFromCarts(params: {
    userId?: ObjectId | string;
    carts: ICartExtended[];
    payment: CreateOrderDto["payment"];
    transactionId?: ObjectId;
    dropoff?: any;
    note?: string;
    deliveryType: "delivery" | "walk-in";
    estimate: EstimateResponse;
    checkoutId?: string | ObjectId; // Optional for backward compatibility, but required for new flow
    // ...other fields as needed
  }): Promise<IOrder[]> {
    const {
      userId,
      carts,
      payment,
      transactionId,
      dropoff,
      deliveryType,
      note,
      estimate,
      checkoutId,
      // ...other fields
    } = params;

    const user = await User.findById(userId);

    // For each cart, create an order
    const orders: IOrder[] = [];
    for (const cart of carts) {
      // Prepare items for order creation

      const { businessId, location: pickup } = (await Outlet.findById(
        cart.outletId,
      ).select("businessId location"))!;

      const items = cart.items.map((item) => ({
        productId: item.productId,
        name: item.name,
        slug: item.slug,
        categoryId: item.categoryId,
        images: item.images,
        price: item.price,
        currency: item.currency,
        discount: item.discount,
        productType: item.productType,
        quantity: item.quantity,
        subtotal: item.subtotal,
        variants: item.variants,
        options: item.options,
      }));

      const vendor = estimate.payoutEstimate.vendors.find(
        (v) => v.outletId.toString() === cart.outletId.toString(),
      )!;
      const rider = estimate.payoutEstimate.riders.find(
        (v) => v.outletId.toString() === cart.outletId.toString(),
      )!;

      logger.info({
        vendor,
        rider,
      });

      const createOrderDto: CreateOrderDto = sanitizeForm({
        ...cart,
        _id: undefined,
        id: undefined,
        createdAt: undefined,
        updatedAt: undefined,
        __v: undefined,
        userId,
        customer: {
          name: user!.fullname,
          phoneNumber: user!.phone,
        },
        outletId: cart.outletId,
        items,
        businessId,
        total: cart.total,
        payment: {
          ...payment,
          amount: Number(cart.total),
        },
        transactionId,
        pickup,
        dropoff,
        deliveryType,
        meta: {
          checkoutSummary: estimate.checkoutSummary,
          payoutSummary: {
            vendor,
            rider,
          },
        },
        couponDiscount: estimate.checkoutSummary.couponDiscount,
        itemDiscount: estimate.checkoutSummary.itemDiscount,
        appliedCoupons: estimate.appliedCoupons,
        // note,
      });

      // // Remove undefined fields (like businessId if not set)
      // Object.keys(createOrderDto).forEach(
      //   (key) =>
      //     createOrderDto[key] === undefined && delete createOrderDto[key],
      // );

      const order = await this.createOrder(createOrderDto);
      orders.push(order);
    }

    // Link orders to Checkout if checkoutId is provided
    if (checkoutId) {
      const orderIds = orders.map((o) => o._id);
      await Checkout.findByIdAndUpdate(checkoutId, {
        $push: { orderIds: { $each: orderIds } },
        "payment.status": "paid",
        status: "completed",
        transactionId,
      });
    }

    return orders;
  }

  async getOrderById(orderId: string): Promise<IOrder | null> {
    return Order.findById(orderId);
  }

  async getOrderByIdMinified(
    orderId: string,
    outletId: string,
  ): Promise<IOrder | null> {
    return Order.findOne({ _id: orderId, outletId }).select("status");
  }
  async getOrderByOrderId(orderId: string): Promise<IOrder | null> {
    // If the provided value looks like a MongoDB ObjectId, try by _id first
    if (mongoose.Types.ObjectId.isValid(orderId)) {
      const byId = await Order.findById(orderId);
      if (byId) {
        return byId;
      }
    }

    // Fallback to querying by the business orderId field
    return Order.findOne({ orderId });
  }

  async getOrderByOrderIdExtended(orderId: string): Promise<IOrder | null> {
    const filter: any = mongoose.Types.ObjectId.isValid(orderId)
      ? { _id: new mongoose.Types.ObjectId(orderId) }
      : { orderId };

    const pipeline: any[] = [
      { $match: filter },
      {
        $lookup: {
          from: "deliveries",
          localField: "deliveryId",
          foreignField: "_id",
          as: "delivery",
          pipeline: [
            { $project: { driverId: 1 } },
            {
              $lookup: {
                from: "drivers",
                localField: "driverId",
                foreignField: "_id",
                as: "driver",
                pipeline: [
                  { $project: { fullname: 1, phone: 1, profilePicture: 1 } },
                  {
                    $lookup: {
                      from: "driverlocations",
                      localField: "_id",
                      foreignField: "driverId",
                      as: "location",
                    },
                  },
                  {
                    $unwind: {
                      path: "$location",
                      preserveNullAndEmptyArrays: true,
                    },
                  },
                  {
                    $addFields: {
                      "location.latitude": {
                        $arrayElemAt: ["$location.location.coordinates", 1],
                      },
                      "location.longitude": {
                        $arrayElemAt: ["$location.location.coordinates", 0],
                      },
                    },
                  },
                  { $project: { "location.location": 0 } },
                ],
              },
            },
            { $unwind: { path: "$driver", preserveNullAndEmptyArrays: true } },
          ],
        },
      },
      { $unwind: { path: "$delivery", preserveNullAndEmptyArrays: true } },
      { $project: { meta: 0 } },
    ];

    const results = await Order.aggregate(pipeline);
    return results.length > 0 ? results[0] : null;
  }

  async getOrderByIdAndOutlet(
    orderId: string,
    outletId: string,
  ): Promise<IOrder | null> {
    return Order.findOne({ _id: orderId, outletId }).select("-deliveryCode");
  }

  /**
   * Aggregation-based fetch for richer order data
   */
  async getOrders(params: {
    businessId?: string;
    outletId?: string;
    userId?: string;
    status?: IOrder["status"];
    search?: string;
    page?: number;
    limit?: number;
    sort?: any;
  }) {
    const filterStages: any[] = [];

    // business
    if (params.businessId) {
      filterStages.push({
        $match: {
          businessId: new mongoose.Types.ObjectId(params.businessId),
        },
      });
    }

    // outlet
    if (params.outletId) {
      filterStages.push({
        $match: {
          outletId: new mongoose.Types.ObjectId(params.outletId),
        },
      });
    }

    // user
    if (params.userId) {
      filterStages.push({
        $match: {
          userId: new mongoose.Types.ObjectId(params.userId),
        },
      });
    }

    // status
    if (params.status) {
      if (params.status === "in-transit") {
        filterStages.push({
          $match: {
            status: { $nin: ["completed", "canceled"] },
            deliveryId: { $ne: null },
          },
        });
      } else {
        filterStages.push({
          $match: { status: params.status },
        });
      }
    }

    // search
    const searchFilter = buildSearchFilter(params, [
      "orderId",
      "customer.name",
      "customer.phoneNumber",
    ]);

    if (searchFilter) {
      filterStages.push({ $match: searchFilter });
    }

    // Sorting
    const sort = params.sort || { createdAt: -1 };

    // Lookup business
    filterStages.push(
      {
        $lookup: {
          from: "businesses",
          localField: "businessId",
          foreignField: "_id",
          as: "business",
        },
      },
      { $unwind: "$business" },
    );

    // Lookup outlet
    filterStages.push(
      {
        $lookup: {
          from: "outlets",
          localField: "outletId",
          foreignField: "_id",
          as: "outlet",
        },
      },
      { $unwind: "$outlet" },
    );

    // Lookup transaction
    filterStages.push(
      {
        $lookup: {
          from: "transactions",
          localField: "transactionId",
          foreignField: "_id",
          as: "transaction",
        },
      },
      {
        $unwind: {
          path: "$transaction",
          preserveNullAndEmptyArrays: true,
        },
      },
    );

    filterStages.push({
      $project: {
        deliveryCode: 0,
      },
    });

    const page = params.page ? Number(params.page) : 1;
    const limit = params.limit ? Number(params.limit) : 20;

    const pipeline = Order.aggregate(filterStages);

    const paginated = await Order.aggregatePaginate(pipeline, {
      page,
      limit,
      sort,
    });

    return paginated;
  }

  async getUserOrders(params: {
    userId?: string;
    status?: IOrder["status"];
    search?: string;
    orderId?: string;
    page?: number;
    limit?: number;
    sort?: any;
  }) {
    const filterStages: any[] = [];

    // user
    if (params.userId) {
      filterStages.push({
        $match: {
          userId: new mongoose.Types.ObjectId(params.userId),
        },
      });
    }

    // orderId
    if (params.orderId) {
      filterStages.push({
        $match: {
          orderId: params.orderId,
        },
      });
    }

    // status
    if (params.status) {
      if (params.status === "pending") {
        filterStages.push({
          $match: { status: { $nin: ["completed", "canceled"] } },
        });
      } else {
        filterStages.push({
          $match: { status: params.status },
        });
      }
    }

    // search
    const searchFilter = buildSearchFilter(params, [
      "orderId",
      "customer.name",
      "customer.phoneNumber",
    ]);

    if (searchFilter) {
      filterStages.push({ $match: searchFilter });
    }

    // Sorting
    const sort = params.sort || { createdAt: -1 };

    // Lookup business
    filterStages.push(
      {
        $lookup: {
          from: "businesses",
          localField: "businessId",
          foreignField: "_id",
          as: "business",
          pipeline: [
            {
              $project: {
                logoUrl: 1,
                name: 1,
              },
            },
          ],
        },
      },
      { $unwind: "$business" },
    );

    // Lookup outlet
    filterStages.push(
      {
        $lookup: {
          from: "outlets",
          localField: "outletId",
          foreignField: "_id",
          as: "outlet",
          pipeline: [
            {
              $project: {
                name: 1,
                phone: 1,
                email: 1,
                image: 1,
              },
            },
          ],
        },
      },
      { $unwind: "$outlet" },
    );

    // deliveryId
    filterStages.push(
      {
        $lookup: {
          from: "deliveries",
          localField: "deliveryId",
          foreignField: "_id",
          as: "delivery",
          pipeline: [
            {
              $project: {
                driverId: 1,
              },
            },
          ],
        },
      },
      { $unwind: { path: "$delivery", preserveNullAndEmptyArrays: true } },
    );

    // deliveryId
    filterStages.push({
      $project: {
        meta: 0,
      },
    });

    const page = params.page ? Number(params.page) : 1;
    const limit = params.limit ? Number(params.limit) : 20;

    const pipeline = Order.aggregate(filterStages);

    const paginated = await Order.aggregatePaginate(pipeline, {
      page,
      limit,
      sort,
    });

    return paginated;
  }

  async updateOrder(
    orderId: string,
    data: UpdateOrderDto,
  ): Promise<IOrder | null> {
    return Order.findByIdAndUpdate(orderId, data, { new: true });
  }

  async deleteOrder(orderId: string): Promise<IOrder | null> {
    return Order.findByIdAndUpdate(orderId, { isDeleted: true }, { new: true });
  }

  async updateOrderStatus(
    orderId: string,
    status: string,
  ): Promise<IOrder | null> {
    return Order.findByIdAndUpdate(orderId, { status: status }, { new: true });
  }

  async updateOrderStatusByOutlet(
    orderId: string,
    outletId: string,
    data: UpdateOrderStatusDto,
  ): Promise<IOrder | null> {
    // const order = await OrderService.getOrderByIdMinified(orderId);
    // if (!order) throw new CustomError("Order not found", 404);
    if (data.status) {
      const notAllowedStatuses = ["cancel", "completed"];

      if (notAllowedStatuses.includes(data.status))
        throw new CustomError("You cannot perform this action!", 406);
    }

    const order = (await Order.findOneAndUpdate(
      { _id: orderId, outletId },
      { status: data.status },
      { new: true },
    ))!;

    if (order.status === "accepted") {
      // notify user,
      orderEmitter.emit(OrderEvents.ORDER_ACCEPTED, order);

      // find rider
      if (order.deliveryType === "delivery") {
        const currentDelivery =
          await DeliveryService.getActiveDeliveryForOrder(orderId);
        if (!currentDelivery) {
          // search and assign rider at this point
          rideRequestEmitter.emit(RideRequestEvents.SEARCH_RIDERS, order);
        }
      }
    }

    if (order.status === "ready") {
      orderEmitter.emit(OrderEvents.ORDER_READY, order);
    }

    return order;
  }

  async completeOrderByOutlet(
    orderId: string,
    outletId: string,
    params: {
      code: string;
    },
  ): Promise<IOrder | null> {
    const order = await Order.findOne({ _id: orderId, outletId }).select(
      "status deliveryCode deliveryType",
    );

    if (!order) throw new CustomError("Order not found", 404);

    if (order.status) {
      const notAllowedStatuses = ["cancel", "completed"];

      if (notAllowedStatuses.includes(order.status))
        throw new CustomError("You cannot perform this action!", 406);
    }

    if (order.deliveryType !== "walk-in") {
      throw new CustomError("Cannot Perform this action!", 406);
    }

    if (order.deliveryCode !== params?.code) {
      throw new CustomError("Invalid Order Code", 406);
    }

    const updatedOrder = await Order.findOneAndUpdate(
      { _id: orderId, outletId },
      {
        status: "completed",
      },
      { new: true },
    );

    orderEmitter.emit(OrderEvents.ORDER_COMPLETED, updatedOrder);

    return updatedOrder;
  }

  /**
   * Cancel an order by setting its status to "canceled", tracking who canceled it, and setting a cancelation reason.
   * @param orderId - The ID of the order to cancel
   * @param params - canceledBy: user (customer/staff/rider), cancelationReason: string
   * @returns The updated (canceled) order or null if not found
   */
  async cancelOrder(
    orderId: string,
    params: {
      canceledBy?: string; // could be 'customer', 'staff', 'admin', 'rider', etc
      cancelationReason?: string;
    },
  ): Promise<IOrder | null> {
    const order = await Order.findById(orderId);
    if (!order) return null;

    order.status = "canceled";
    order.canceledBy = params.canceledBy;
    order.cancelationReason = params.cancelationReason;
    await order.save();

    orderEmitter.emit(OrderEvents.ORDER_CANCELED_BY_USER, order);

    return order;
  }

  async cancelOrderByOutlet(
    orderId: string,
    outletId: string,
    params: {
      canceledBy?: string; // could be 'customer', 'staff', 'admin', 'rider', etc
      cancelationReason?: string;
    },
  ): Promise<IOrder | null> {
    const order = await OrderService.getOrderByIdMinified(orderId, outletId);

    if (!order) throw new CustomError("Order not found", 404);
    const statuses = ["awaiting"];

    if (!statuses.includes(order.status))
      throw new CustomError("You cannot cancel this order", 406);

    // We set the status to 'canceled', add canceledBy & cancelationReason
    const updatedOrder = await Order.findOneAndUpdate(
      { _id: orderId, outletId },
      {
        status: "canceled",
        canceledBy: params.canceledBy,
        cancelationReason: params.cancelationReason,
      },
      { new: true },
    );

    orderEmitter.emit(OrderEvents.ORDER_CANCELED_BY_VENDOR, updatedOrder);

    return updatedOrder;
  }

  /**
   * Get order timeline (status history)
   */
  async getOrderTimeline(orderId: string) {
    const order = await Order.findById(orderId, { timeline: 1, status: 1 });
    return order?.timeline || [];
  }

  /**
   * Add a new entry to the order timeline with the provided status
   * @param orderId
   * @param status
   */
  async updateOrderTimeline(
    orderId: string | ObjectId,
    status: string,
  ): Promise<IOrder | null> {
    return await Order.findByIdAndUpdate(
      orderId,
      {
        $push: { timeline: { status, timestamp: new Date() } },
      },
      {
        new: true,
      },
    );
  }

  /**
   * Add a new entry to the order timeline with the provided status
   * @param orderId
   * @param status
   */
  async updateOrderTimelines(
    orderId: string | ObjectId,
    statuses: string[],
  ): Promise<IOrder | null> {
    const timelines = statuses.map((status) => ({
      status: status,
      timestamp: new Date(),
    }));
    return await Order.findByIdAndUpdate(
      orderId,
      {
        $push: { timeline: { $each: timelines } },
      },
      {
        new: true,
      },
    );
  }
}

const OrderService = new OrderServiceImpl();
export default OrderService;
