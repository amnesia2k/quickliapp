import EventEmitter from "node:events";
import SocketServer from "../../app/sockets";
import User from "../../models/User.model";
import { IOrder } from "../../models/Order.model";
import FcmService from "../../services/fcm/fcm.service";
import Outlet from "../../models/Outlet.model";
import logger from "../../utils/logger/logger.util";
import Staff, { IStaff } from "../../models/Staff.model";
import Vendor from "../../models/Vendor.model";
import OrderService from "../../services/order/order.service";
import OutletService from "../../services/outlets/outlets.service";
import productService from "../../services/products/products.service";
import emailEmitter, { EmailEvents } from "../email/email.event";
import Delivery, { IDelivery } from "../../models/Delivery.model";
import VendorTransactionsService from "../../services/vendortransactions/vendortransactions.service";
import VendorTransaction, {
  IVendorTransaction,
} from "../../models/VendorTransaction.model";
import orderPayoutsEmitter, {
  OrderPayoutsEvents,
} from "./order.payouts.events";
import rideRequestEmitter, {
  RideRequestEvents,
} from "../riderequest/riderequest.event";
import OrderPaymentsService from "../../services/order/order.payments.service";
import notificationEmitter, {
  NotificationEvents,
} from "../notifications/notifications.event";
import { ActivityTypeValues } from "../../models/Notification.model";
import DriverService from "../../services/drivers/drivers.service";
import Driver from "../../models/Driver.model";
import activityEvents, {
  ActivityEvents,
} from "../activities/activities.events";

class OrderEmitter extends EventEmitter {}
const orderEmitter = new OrderEmitter();

export enum OrderEvents {
  ORDER_ACCEPTED = "ORDER_ACCEPTED",
  ORDER_READY = "ORDER_READY",
  ORDER_CREATED = "ORDER_CREATED",
  ORDER_COMPLETED = "ORDER_COMPLETED",

  ORDER_CANCELED_BY_USER = "ORDER_CANCELED_BY_USER",
  ORDER_CANCELED_BY_VENDOR = "ORDER_CANCELED_BY_VENDOR",
  ORDER_CANCELED_BY_RIDER = "ORDER_CANCELED_BY_RIDER",
  ORDER_CANCELED_BY_ADMIN = "ORDER_CANCELED_BY_ADMIN",

  CANCEL_ONGOING_DELIVERY = "CANCEL_ONGOING_DELIVERY",

  RIDER_ACCEPTED = "RIDER_ACCEPTED",
  RIDER_AT_VENDOR = "RIDER_AT_VENDOR",
  RIDER_PICKUP_ORDER = "RIDER_PICKUP_ORDER",
  RIDER_ARRIVED = "RIDER_ARRIVED",
  RIDER_DROPPED_OFF_ORDER = "RIDER_DROPPED_OFF_ORDER",
}

orderEmitter.on(OrderEvents.ORDER_CREATED, async (order: IOrder) => {
  try {
    const data = {
      event: "order/update",
      data: JSON.stringify(order),
    };

    await OutletService.notifyBusiness(order.outletId, {
      notification: {
        title: "New Order Received",
        body: `You have received a new order. Please review the order details and get ready to fulfill it promptly.`,
      },
      data,
    });

    const outlet = await Outlet.findById(order.outletId).select("email name");
    const recipient = outlet?.email;
    if (recipient) {
      const vendorName = (outlet?.name && `${outlet?.name} Team`) ?? "there!";
      const customerName = order.customer?.name || "Customer";
      const customerAddress =
        order.dropoff?.address ||
        order.dropoff?.city ||
        order.dropoff?.state ||
        "";
      const amount = order.payment?.amount ?? order.total;

      emailEmitter.emit(EmailEvents.SEND_DYNAMIC_EMAIL, {
        to: recipient,
        subject: "New Order Alert on Quickli App",
        template: "vendor_new_order",
        context: {
          vendorName,
          customerName,
          orderNumber: order.orderId,
          customerAddress,
          amount,
        },
      });
    }

    // post order creation...
    await Promise.allSettled(
      order.items.map((item) => {
        if (item.productType === "fixed") {
          return productService.decrementProductAvailableQuantitySilent(
            item.productId,
          );
        }
      }),
    );
  } catch (error) {
    logger.error("Failed to process ORDER_CREATED event", error);
  }
});

orderEmitter.on(OrderEvents.ORDER_ACCEPTED, async (order: IOrder) => {
  try {
    // type delivery

    const data = {
      event: "order/update",
      data: JSON.stringify(order),
    };

    if (order?.userId) {
      const user = (await User.findById(order!.userId))!;
      const token = user.fcmToken;

      SocketServer.instance.io.sockets
        .to(`user:${user._id}`)
        .emit("order/update", data);

      await FcmService.send({
        token,
        notification: {
          title: "Order Accepted",
          body: `Your order has been accepted and is being processed.`,
        },
        data,
      });
    }
  } catch (error) {
    logger.error("Failed to process ORDER_ACCEPTED event", error);
  }
});

orderEmitter.on(OrderEvents.ORDER_READY, async (order: IOrder) => {
  try {
    // type delivery

    await order.populate("deliveryId");
    const data = {
      event: "order/update",
      data: JSON.stringify(order),
    };

    if (order?.userId) {
      const user = (await User.findById(order!.userId))!;
      const token = user.fcmToken;

      SocketServer.instance.io.sockets
        .to(`user:${user._id}`)
        .emit("order/update", data);

      await FcmService.send({
        token,
        notification: {
          title: "Order Ready For Pickup",
          body:
            order.deliveryType === "delivery"
              ? `Your order has been prepared and it is ready for pickup.`
              : `Your order is ready and awaiting pickup. Please proceed to collect your order.`,
        },
        data,
      });
    }
  } catch (error) {
    logger.error("Failed to process ORDER_ACCEPTED event", error);
  }
});

orderEmitter.on(
  OrderEvents.RIDER_ACCEPTED,
  async (orderId: string, delivery: IDelivery) => {
    const order = (await OrderService.updateOrderTimeline(
      orderId,
      "rider:accepted",
    ))!;
    try {
      await OrderService.updateOrder(orderId, {
        deliveryId: String(delivery._id),
      });

      // Notify the user that a driver has accepted the order (broadcast update)
      const data = {
        event: "order/update",
        data: JSON.stringify({
          ...order.toJSON(),
          delivery: { _id: delivery._id, driverId: delivery.driverId },
        }),
      };

      const vendorData = {
        event: "order/update",
        data: JSON.stringify(order),
      };

      // Find the user (customer) and get their FCM token
      const user = await User.findById(order.userId).select("fcmToken");
      if (user) {
        // Socket broadcast
        SocketServer.instance.io.sockets
          .to(`user:${order.userId}`)
          .emit("order/update", data);

        // FCM notification
        await FcmService.send({
          token: user.fcmToken,
          notification: {
            title: "Delivery En Route",
            body: "Your delivery hero is on the way to pick up your package!",
          },
          data,
        });
      }

      await OutletService.notifyBusiness(order.outletId, {
        notification: {
          title: `Order #${order.orderId}`,
          body: `Delivery Hero on the way`,
        },
        data: vendorData,
      });
    } catch (error) {
      logger.error("Failed to process RIDER_ACCEPTED event", error);
    }
  },
);

orderEmitter.on(
  OrderEvents.RIDER_AT_VENDOR,
  async (orderId: string, delivery: IDelivery) => {
    const order = (await OrderService.updateOrderTimeline(
      orderId,
      "rider:at-vendor",
    ))!;
    try {
      // Notify the user that a driver has accepted the order (broadcast update)
      const data = {
        event: "order/update",
        data: JSON.stringify({
          ...order.toJSON(),
          delivery: { _id: delivery._id, driverId: delivery.driverId },
        }),
      };

      const vendorData = {
        event: "order/update",
        data: JSON.stringify(order),
      };

      // Find the user (customer) and get their FCM token
      const user = await User.findById(order.userId).select("fcmToken");
      if (user) {
        // Socket broadcast
        SocketServer.instance.io.sockets
          .to(`user:${order.userId}`)
          .emit("order/update", data);

        // FCM notification
        await FcmService.send({
          token: user.fcmToken,
          notification: {
            title: "Your Delivery Hero Has Arrived at Vendor",
            body: "Your delivery hero has arrived at the vendor to pick up your package.",
          },
          data,
        });
      }

      await OutletService.notifyBusiness(order.outletId, {
        notification: {
          title: `Order #${order.orderId}`,
          body: `Delivery Hero At Your Place`,
        },
        data: vendorData,
      });
    } catch (error) {
      logger.error("Failed to process RIDER_AT_VENDOR event", error);
    }
  },
);

orderEmitter.on(
  OrderEvents.RIDER_PICKUP_ORDER,
  async (orderId: string, delivery: IDelivery) => {
    // await OrderService.updateOrderTimeline(orderId, "rider:picked-up-order");

    // const order = (await OrderService.updateOrderTimeline(
    //   orderId,
    //   "rider:in-transit",
    // ))!;

    try {
      const order = (await OrderService.updateOrderTimelines(orderId, [
        "rider:picked-up-order",
        "rider:in-transit",
      ]))!;
      // Notify the user that a driver has accepted the order (broadcast update)
      const data = {
        event: "order/update",
        data: JSON.stringify({
          ...order.toJSON(),
          delivery: { _id: delivery._id, driverId: delivery.driverId },
        }),
      };

      // Find the user (customer) and get their FCM token
      const user = await User.findById(order.userId).select("fcmToken");
      if (user) {
        // Socket broadcast
        SocketServer.instance.io.sockets
          .to(`user:${order.userId}`)
          .emit("order/update", data);

        // FCM notification
        await FcmService.send({
          token: user.fcmToken,
          notification: {
            title: "Your Order Is On The Way!",
            body: "Your delivery hero has picked up your package and is heading to you.",
          },
          data,
        });
      }
    } catch (error) {
      logger.error("Failed to process RIDER_PICKUP_ORDER event", error);
    }
  },
);

orderEmitter.on(
  OrderEvents.ORDER_COMPLETED,
  async (
    order: IOrder,
    by: "outlet" | "rider" | "admin" = "outlet",
    meta: { delivery?: IDelivery } = {},
  ) => {
    // const order = (await OrderService.updateOrderStatus(orderId, "completed"))!;

    try {
      orderPayoutsEmitter.emit(
        OrderPayoutsEvents.INITIATE_PENDING_PAYOUT,
        order,
      );

      // Notify the user that a driver has accepted the order (broadcast update)
      const data = {
        event: "order/update",
        data: JSON.stringify({
          ...order.toJSON(),

          ...(meta?.delivery
            ? {
                delivery: {
                  _id: meta.delivery._id,
                  driverId: meta.delivery.driverId,
                },
              }
            : {}),
        }),
      };

      const vendorData = {
        event: "order/update",
        data: JSON.stringify(order),
      };

      // Find the user (customer) and get their FCM token
      const user = await User.findById(order.userId).select("fcmToken");
      if (user) {
        // Socket broadcast
        SocketServer.instance.io.sockets
          .to(`user:${order.userId}`)
          .emit("order/update", data);

        // FCM notification
        await FcmService.send({
          token: user.fcmToken,
          notification: {
            title: "Order Completed!",
            body: "Your order has been recieved successfully. Thank you for choosing us!",
          },
          data,
        });

        await OutletService.notifyBusiness(order.outletId, {
          notification: {
            title: `Order #${order.orderId}`,
            body: `Order Completed!`,
          },
          data: vendorData,
        });
      }

      activityEvents.emit(ActivityEvents.ORDER_COMPLETED, {
        userId: user!._id,
        orderId: order._id,
      });

      // Emit ORDER_FULFILLED for vendor points & rewards
      activityEvents.emit(ActivityEvents.ORDER_FULFILLED, {
        businessId: order.businessId,
        orderId: order._id,
      });

      // Emit DELIVERY_COMPLETED for rider points & rewards
      if (meta?.delivery?.driverId) {
        activityEvents.emit(ActivityEvents.DELIVERY_COMPLETED, {
          driverId: meta.delivery.driverId,
        });
      }
    } catch (error) {
      logger.error("Failed to process ORDER_COMPLETED event", error);
    }
  },
);

orderEmitter.on(
  OrderEvents.RIDER_DROPPED_OFF_ORDER,
  async (orderId: string, delivery: IDelivery) => {
    try {
      //PROBATION
      await OrderService.updateOrderTimeline(
        orderId,
        "rider:dropped-off-order",
      );
      const order = (await OrderService.updateOrderStatus(
        orderId,
        "completed",
      ))!;

      orderEmitter.emit(OrderEvents.ORDER_COMPLETED, order, "rider", {
        delivery,
      });

      // orderPayoutsEmitter.emit(
      //   OrderPayoutsEvents.INITIATE_PENDING_PAYOUT,
      //   order,
      // );

      // // PROCESS_PENDING_PAYOUT

      // // Notify the user that a driver has accepted the order (broadcast update)
      // const data = {
      //   event: "order/update",
      //   data: JSON.stringify({
      //     ...order.toJSON(),
      //     delivery: { _id: delivery._id, driverId: delivery.driverId },
      //   }),
      // };

      // const vendorData = {
      //   event: "order/update",
      //   data: JSON.stringify(order),
      // };
      // // Find the user (customer) and get their FCM token
      // const user = await User.findById(order.userId).select("fcmToken");
      // if (user) {
      //   // Socket broadcast
      //   SocketServer.instance.io.sockets
      //     .to(`user:${order.userId}`)
      //     .emit("order/update", data);

      //   // FCM notification
      //   await FcmService.send({
      //     token: user.fcmToken,
      //     notification: {
      //       title: "Order Completed!",
      //       body: "Your order has been delivered successfully. Thank you for choosing us!",
      //     },
      //     data,
      //   });

      //   await OutletService.notifyBusiness(order.outletId, {
      //     notification: {
      //       title: `Order #${order.orderId}`,
      //       body: `Order Completed!`,
      //     },
      //     data: vendorData,
      //   });
      // }
    } catch (error) {
      logger.error("Failed to process RIDER_DROPPED_OFF_ORDER event", error);
    }
  },
);

orderEmitter.on(
  OrderEvents.CANCEL_ONGOING_DELIVERY,
  async (order: IOrder, cancelledBy: string = "user") => {
    try {
      if (order.deliveryId) {
        const delivery = await Delivery.findOneAndUpdate(
          {
            _id: order.deliveryId,
            completed: false,
            cancelled: false,
          },
          {
            cancelled: true,
            cancelledBy,
          },
          {
            new: true,
          },
        );
        if (!delivery) return;

        const driver = await Driver.findById(delivery.driverId);

        const data = {
          event: "delivery/update",
          data: JSON.stringify(delivery),
        };

        SocketServer.instance.io.sockets
          .to(`user:${driver!._id}`)
          .emit("delivery/update", data);

        notificationEmitter.emit(NotificationEvents.SEND_NOTIFICATION, {
          user: driver,
          notification: {
            title: "Delivery Cancelled!",
            message: `This Delivery #${delivery?.ref} Has been cancelled!`,
            activityType: ActivityTypeValues.Order,
            referenceId: delivery._id,
          },
          data,
        });
      }
    } catch (error) {
      logger.error("Failed to process CANCEL_ONGOING_DELIVERY event", error);
    }
  },
);

orderEmitter.on(OrderEvents.ORDER_CANCELED_BY_USER, async (order: IOrder) => {
  try {
    orderPayoutsEmitter.emit(OrderPayoutsEvents.PROCESS_USER_REFUND, order);
    orderEmitter.emit(OrderEvents.CANCEL_ONGOING_DELIVERY, order, "user");

    const vendorData = {
      event: "order/update",
      data: JSON.stringify(order),
    };
    await OutletService.notifyBusiness(order.outletId, {
      notification: {
        title: `Order Cancelled`,
        body: `Order #${order.orderId} was cancelled by the customer.`,
      },
      data: vendorData,
    });
  } catch (error) {
    logger.error("Failed to process ORDER_CANCELED_BY_USER event", error);
  }
});

orderEmitter.on(OrderEvents.ORDER_CANCELED_BY_VENDOR, async (order: IOrder) => {
  try {
    orderPayoutsEmitter.emit(OrderPayoutsEvents.PROCESS_USER_REFUND, order);
    orderEmitter.emit(OrderEvents.CANCEL_ONGOING_DELIVERY, order, "vendor");

    if (order.userId) {
      const user = await User.findById(order.userId).select("fcmToken");
      const outlet = await Outlet.findById(order.outletId).select("name");

      if (user) {
        const data = {
          event: "order/update",
          data: JSON.stringify(order),
        };

        SocketServer.instance.io.sockets
          .to(`user:${order.userId}`)
          .emit("order/update", data);

        if (user.fcmToken) {
          await FcmService.send({
            token: user.fcmToken,
            notification: {
              title: "Order Cancelled",
              body: `Your order from ${outlet?.name || "the vendor"} has been cancelled.`,
            },
            data,
          });
        }
      }
    }
  } catch (error) {
    logger.error("Failed to process ORDER_CANCELED_BY_VENDOR event", error);
  }
});

orderEmitter.on(
  OrderEvents.ORDER_CANCELED_BY_RIDER,
  async (
    orderId: string,
    delivery: IDelivery,
    driver: any,
    excludeFromDispatch: boolean = false,
  ) => {
    try {
      const order = (await OrderService.getOrderById(orderId))!;

      // const order = await OrderService.updateOrder(orderId, {
      //   deliveryId: null,
      // });

      // 6. Find Another Rider
      rideRequestEmitter.emit(
        RideRequestEvents.SEARCH_RIDERS,
        order,
        excludeFromDispatch ? [driver._id] : [],
      );

      // // 1. Update Order Timeline (Silent)
      // const order = (await OrderService.updateOrderTimeline(
      //   orderId,
      //   "rider:cancelled-order" as any,
      // ))!;

      // 2. Process Cancellation Penalty (Debit Driver & Credit Platform)

      // await OrderPaymentsService.processRiderCancellationPenalty(
      //   driver,
      //   order._id,
      // );
    } catch (error) {
      logger.error("Failed to process ORDER_CANCELED_BY_RIDER event", error);
    }
  },
);

orderEmitter.on(OrderEvents.ORDER_CANCELED_BY_ADMIN, async (order: IOrder) => {
  try {
    orderPayoutsEmitter.emit(OrderPayoutsEvents.PROCESS_USER_REFUND, order);
    orderEmitter.emit(OrderEvents.CANCEL_ONGOING_DELIVERY, order, "admin");

    // Notify User
    if (order.userId) {
      const user = await User.findById(order.userId).select("fcmToken");
      const outlet = await Outlet.findById(order.outletId).select("name");

      if (user) {
        const data = {
          event: "order/update",
          data: JSON.stringify(order),
        };

        SocketServer.instance.io.sockets
          .to(`user:${order.userId}`)
          .emit("order/update", data);

        if (user.fcmToken) {
          await FcmService.send({
            token: user.fcmToken,
            notification: {
              title: "Order Cancelled",
              body: `Your order from ${outlet?.name || "the vendor"} has been cancelled.`,
            },
            data,
          });
        }
      }
    }

    // Notify Vendor
    const vendorData = {
      event: "order/update",
      data: JSON.stringify(order),
    };

    await OutletService.notifyBusiness(order.outletId, {
      notification: {
        title: `Order Cancelled`,
        body: `Order #${order.orderId} was cancelled by the Support Team.`,
      },
      data: vendorData,
    });
  } catch (error) {
    logger.error("Failed to process ORDER_CANCELED_BY_ADMIN event", error);
  }
});

export default orderEmitter;
