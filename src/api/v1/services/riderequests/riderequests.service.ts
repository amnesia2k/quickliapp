import { Types } from "mongoose";
import { ILocation } from "../../utils/types/location.type";
import RideRequest from "../../models/RideRequest.model";
import DeliveryService from "../delivery/delivery.service";
import { getInitialName, CustomError, getTimestamp, getID } from "../../utils";
import FcmService from "../fcm/fcm.service";
import UserService from "../users/user.service";
import { IDelivery } from "../../models/Delivery.model";
import moment from "moment";
import orderEmitter, { OrderEvents } from "../../events/order/order.events";
import DriverService from "../drivers/drivers.service";
import { IOrder } from "../../models/Order.model";
import OrderService from "../order/order.service";
import DriverLocationService from "../drivers/drivers.location.service";
import SocketServer from "../../app/sockets";
import { Server } from "socket.io";
import SettingsService from "../settings/settings.service";

import {
  ActivityType,
  ActivityTypeValues,
} from "../../models/Notification.model";
import notificationEmitter, {
  NotificationEvents,
} from "../../events/notifications/notifications.event";
import logger from "../../utils/logger/logger.util";
import rideRequestEmitter, {
  RideRequestEvents,
} from "../../events/riderequest/riderequest.event";

/**
 * DTOs for accepting and cancelling ride requests.
 */
export interface AcceptRideDTO {
  requestId: string;
  userId: string;
  paymentMethod: string;
  price: number;
  pickup: ILocation;
  dropoff: ILocation;
  location?: { lat: number; lng: number }; // optional: coordinates of driver
  rideType?: "ride" | "delivery";
  driverId: string;
}

export interface RideRequestCancelDTO {
  requestId: string;
  driverId: string;
}

/**
 * Ride Request Service using mongoose (method names reflect actions).
 */
class RideRequestServiceImpl {
  /**
   * Create a new ride request for a driver.
   */
  async create(payload: {
    driverId: Types.ObjectId | string;
    userId: Types.ObjectId | string;
    paymentMethod: string;
    price: number;
    pickup: ILocation;
    dropoff: ILocation;
    rideType?: string;
    requestedAt?: string;
    orderId?: Types.ObjectId | string;
    expiresAt: Date | string;
    expiresIn: number;
    distance: number;
  }) {
    const rideRequest = await RideRequest.create({
      ...payload,
      paymentMethod: payload.paymentMethod,
      rideType: payload.rideType || "delivery",
      requestedAt: payload.requestedAt || new Date(),
    });
    return rideRequest;
  }

  /**
   * Get all ride requests for a driver.
   */
  async getAll(driverId: Types.ObjectId | string) {
    return RideRequest.find({
      driverId,
      expiresAt: {
        $gt: new Date(),
      },
    });
  }

  /**
   * Get a ride request by its ID.
   */
  async getById(requestId: string) {
    const rideRequest = await RideRequest.findById(requestId);
    if (!rideRequest) throw new CustomError("Ride Request not found", 404);
    return rideRequest;
  }

  /**
   * Update a ride request by its ID.
   */
  async update(
    requestId: string,
    updates: Partial<{
      paymentMethod: string;
      price: number;
      pickup: ILocation;
      dropoff: ILocation;
      rideType: string;
      requestedAt: Date;
    }>,
  ) {
    const updated = await RideRequest.findByIdAndUpdate(requestId, updates, {
      new: true,
    });
    if (!updated) throw new CustomError("Ride Request not found", 404);
    return updated;
  }

  /**
   * Delete a ride request by its id.
   */
  async delete(driverId: string, requestId: string) {
    const deleted = await RideRequest.findOneAndDelete({
      driverId,
      _id: requestId,
    });
    if (!deleted) throw new CustomError("Ride Request not found", 404);
    return { message: "Ride Request deleted successfully." };
  }

  /**
   * Accept a ride request:
   *   - Creates a Delivery from this ride request.
   *   - Deletes the original RideRequest.
   *   - Notifies the user via FCM.
   */
  async acceptRide(
    driverId: string,
    { requestId, location }: { requestId: string; location: ILocation },
  ): Promise<{ delivery: any }> {
    const rideRequest = await RideRequest.findOne({ _id: requestId, driverId });
    if (!rideRequest) {
      throw new CustomError("This ride request not found!", 404);
    }

    const {
      userId,
      paymentMethod,
      price,
      pickup,
      dropoff,
      rideType = "delivery",
    } = rideRequest;

    // Optionally check for valid location input
    if (location && (!location.lat || !location.lng)) {
      throw new CustomError("Please enter your location coordinates", 400);
    }

    const orderId = rideRequest.orderId || rideRequest._id;

    // If a Delivery already exists with this requestId (conflict/expired)
    // const existingDelivery = await DeliveryService.getById(String(orderId));
    // Check for any ACTIVE delivery for this order, not just ID collision
    const existingDelivery =
      await DeliveryService.getActiveDeliveryForOrder(orderId);

    if (existingDelivery) {
      throw new CustomError("This ride request is Expired!", 406);
    }

    const user = await UserService.getUserById(userId);
    if (!user) throw new CustomError("User not found!", 404);

    // const token = user.fcmToken;
    // if (!token) throw new CustomError("Ride can't be accepted!", 406);

    // Define minimal fields that map from RideRequest to Delivery for creation
    interface IRideRequestToDelivery {
      _id: string;
      userId: Types.ObjectId;
      driverId: Types.ObjectId;
      paymentMethod: string;
      price: number;
      pickup: ILocation;
      dropoff: ILocation;
      rideType: "delivery" | "ride";
      createdAt?: Date;
      orderId?: Types.ObjectId;
      ref?: string;
    }

    const deliveryId = new Types.ObjectId().toString();

    const deliveryData: IRideRequestToDelivery = {
      // _id: String(orderId),
      _id: deliveryId, // Generate new unique ID
      userId: new Types.ObjectId(userId),
      driverId: new Types.ObjectId(driverId),
      paymentMethod,
      price,
      pickup,
      dropoff,
      rideType,
      ref: deliveryId.slice(-6),
      // createdAt: rideRequest.requestedAt || new Date(),
      orderId: rideRequest?.orderId ?? undefined,
    };
    const delivery = await DeliveryService.create(deliveryData);

    // Remove ride request after accept
    await this.delete(driverId, requestId);

    if (rideRequest?.orderId) {
      orderEmitter.emit(
        OrderEvents.RIDER_ACCEPTED,
        rideRequest.orderId,
        delivery,
      );
    }

    // const data = {
    //   event: "ride/accepted",
    //   data: JSON.stringify({
    //     driverId,
    //     delivery,
    //   }),
    // };

    // // Send notification
    // try {
    //   const notification =
    //     rideType === "ride"
    //       ? {
    //           title: "Ride Accepted",
    //           body: `Your Driver is on the way to pick you 🚗`,
    //         }
    //       : {
    //           title: "Your parcel was picked up",
    //           body: "Your Driver is on the way to pick up your parcel 😇",
    //         };

    //   await FcmService.send({
    //     token,
    //     notification,
    //     data,
    //   });
    // } catch (e) {
    //   console.log(e);
    // }

    return { delivery };
  }

  /**
   * Cancel a ride request:
   *   - Deletes the original RideRequest.
   *   - Notifies the user.
   */
  async rejectRide({
    requestId,
    driverId,
  }: RideRequestCancelDTO): Promise<void> {
    await this.delete(driverId, requestId);

    // if (token) {
    //   try {
    //     await FcmService.send({
    //       token,
    //       notification: {
    //         title: "Ride Request Cancelled!",
    //         body: `The requested driver cancelled the ride request.`,
    //       },
    //       data: {
    //         event: "ride/request/cancel",
    //         data: JSON.stringify({
    //           requestId,
    //           driverId,
    //         }),
    //       },
    //     });
    //   } catch (e) {
    //     console.log("Error sending ride cancel notification", e);
    //   }
    // }
  }

  // You may add more CRUD or logic methods as needed, following the above pattern.

  /**
   * Manually trigger a rider search for an order.
   * Checks for active deliveries first.
   */
  async manualOrderSearch(orderId: string) {
    const order = await OrderService.getOrderById(orderId);
    if (!order) throw new CustomError("Order not found", 404);

    const activeDelivery =
      await DeliveryService.getActiveDeliveryForOrder(orderId);
    if (activeDelivery) {
      throw new CustomError(
        "Order already has an active delivery assigned.",
        400,
      );
    }

    // Trigger the standard search
    rideRequestEmitter.emit(RideRequestEvents.SEARCH_RIDERS, order);
    return { message: "Rider search initiated successfully." };
  }

  /**
   * Manually assign (send request to) a specific driver.
   */
  async sendRequestToDriver(orderId: string, driverId: string) {
    const order = await OrderService.getOrderById(orderId);
    if (!order) throw new CustomError("Order not found", 404);

    const activeDelivery =
      await DeliveryService.getActiveDeliveryForOrder(orderId);
    if (activeDelivery) {
      throw new CustomError(
        "Order already has an active delivery assigned.",
        400,
      );
    }

    const driverLocation = await DriverLocationService.getLocation(driverId);
    if (!driverLocation) {
      throw new CustomError("Driver location not found", 404);
    }

    // Reuse dispatch logic but for a single driver
    // We construct a single-item array to reuse dispatchToDrivers or just do it inline.
    // Given dispatchToDrivers is private and simple, we can call it if we mock the structure, or just direct call.
    // dispatchToDrivers expects { driverId, driver, distance } objects.
    // fetch full driver object
    const driver = await DriverService.getById(driverId); // Assuming UserService or Driver model
    if (!driver) throw new CustomError("Driver not found", 404);

    // Calculate distance (simple haversine or just 0 if manual override, but better to have it)
    // We can use 0 or calculate it. Let's trust logic to handle it.
    // Actually dispatchToDrivers logic uses distance just for storing in request.
    const mockDriverLocation = {
      driverId: driver._id,
      driver: driver,
      distance: 0, // Manual assignment, distance maybe less relevant or we calculate it
    };

    // Calculate real distance if needed, but for now 0 is safe for manual override.

    await this.dispatchToDrivers(order, [mockDriverLocation]);

    return { message: "Request sent to driver successfully." };
  }

  // You may add more CRUD or logic methods as needed, following the above pattern.
  orderSearch = async (order: IOrder, excludeList: string[] = []) => {
    // logger.info("Search Start");

    await OrderService.updateOrderTimeline(order.id, "rider:searching");
    // broadcast to the user rider is searching

    const { pickup } = order;

    // Fetch settings for radius and walker constraints
    const settings = await SettingsService.getSettings();
    const defaultRadiusKm = settings.general.defaultOrderRadius || 6; // Default to 1km if not set
    const walkerSettings = settings.customer.deliveryFees.find(
      (f) => f.vehicleType === "walker",
    );
    const walkerMaxDistanceKm = walkerSettings?.maxDistanceKm || 3;

    let foundDrivers = false;
    let retryCount = 1;
    const maxRetries = 3;

    while (!foundDrivers && retryCount <= maxRetries) {
      // logger.info("Search Try", retryCount);

      const adaptiveRadius = retryCount > 1 ? (retryCount - 1) * 2 : 0;
      const searchRadiusKm = defaultRadiusKm + adaptiveRadius;
      // console.log(`Searching riders... Attempt ${retryCount}, Radius: ${searchRadiusKm}km`);

      const allNearbyDrivers = await DriverLocationService.findNearbyDrivers(
        pickup.lat,
        pickup.lng,
        searchRadiusKm,
        15,
        excludeList,
      );

      // Filter drivers
      const eligibleDrivers = allNearbyDrivers.filter((d) => {
        // If driver is a walker, check distance constraint
        if (
          d.driver.vehicleType === "walker" ||
          d.driver.driverType === "walker"
        ) {
          const distanceKm = d.distance;

          // console.log("Skipped a walker driver", d.driver);
          if (distanceKm > walkerMaxDistanceKm) {
            return false;
          }
        }
        return true;
      });

      if (eligibleDrivers.length > 0) {
        // logger.info("Drivers found");
        foundDrivers = true;
        await this.dispatchToDrivers(order, eligibleDrivers);
      } else {
        // logger.info("No drivers found");
        retryCount++;
        if (retryCount <= maxRetries) {
          // Optional: wait a bit? The prompt says "do this until third retry", implying immediate retry or logical retry steps.
          // In a real async job, we'd delay. Here we just expand search immediately if no one found in inner ring.
        }
      }
    }
  };

  private async dispatchToDrivers(order: IOrder, driverLocations: any[]) {
    const deliveryPrice =
      order.meta?.payoutSummary?.rider?.payoutAmount || 1000;

    const deliveryRequestExpiryMinutes = 5;

    for (const driverLocation of driverLocations) {
      try {
        const request = {
          driverId: String(driverLocation.driverId),
          userId: String(order.userId),
          paymentMethod: order.payment.method,
          price: deliveryPrice,
          pickup: order.pickup,
          dropoff: order.dropoff,
          rideType: "delivery",
          requestedAt: getTimestamp(),
          expiresAt: moment(getTimestamp())
            .add(deliveryRequestExpiryMinutes, "minutes")
            .toDate(),
          expiresIn: deliveryRequestExpiryMinutes * 60,
          orderId: order.id,
          distance: driverLocation.distance,
        };

        const driver = driverLocation.driver;
        const rideRequest = await this.create(request);

        const data = {
          event: "ride/request",
          data: JSON.stringify(rideRequest),
        };

        SocketServer.instance.io.sockets
          .to(`user:${driver._id}`)
          .emit("ride/request", data);

        notificationEmitter.emit(NotificationEvents.SEND_NOTIFICATION, {
          user: driver,
          notification: {
            title: "New Delivery Request",
            message: `Delivery from ${order.pickup?.address ?? "An outlet"} to ${order.dropoff.address}`,
            activityType: ActivityTypeValues.rideRequest,
            referenceId: rideRequest._id,
          },
          data,
        });
      } catch (e) {
        logger.info("error emitting event", e);
      }
    }
  }
}

const RideRequestService = new RideRequestServiceImpl();
export default RideRequestService;
