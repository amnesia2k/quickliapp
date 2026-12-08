import EventEmitter from "node:events";
import OrderService from "../../services/order/order.service";
import DriverLocationService from "../../services/drivers/drivers.location.service";
import { IOrder } from "../../models/Order.model";
import RideRequestService from "../../services/riderequests/riderequests.service";
import { getTimestamp } from "../../utils";
import { Types } from "mongoose";

class RideRequestEmitter extends EventEmitter {}
const rideRequestEmitter = new RideRequestEmitter();

export enum RideRequestEvents {
  SEARCH_RIDERS = "SEARCH_RIDERS",
}

rideRequestEmitter.on(
  RideRequestEvents.SEARCH_RIDERS,
  RideRequestService.orderSearch,
);

export default rideRequestEmitter;
