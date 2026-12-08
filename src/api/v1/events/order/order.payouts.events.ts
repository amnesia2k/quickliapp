import EventEmitter from "node:events";
import { IOrder } from "../../models/Order.model";
import OrderPaymentsService from "../../services/order/order.payments.service";

class OrderPayoutsEmitter extends EventEmitter {}

const orderPayoutsEmitter = new OrderPayoutsEmitter();

export enum OrderPayoutsEvents {
  INITIATE_PENDING_PAYOUT = "INITIATE_PENDING_PAYOUT",
  PROCESS_PAYOUTS = "PROCESS_PAYOUTS",
  PROCESS_USER_REFUND = "PROCESS_USER_REFUND",
}

orderPayoutsEmitter.on(
  OrderPayoutsEvents.INITIATE_PENDING_PAYOUT,
  async (order: IOrder) => {
    await OrderPaymentsService.initiatePendingPayout(order);
  },
);

orderPayoutsEmitter.on(OrderPayoutsEvents.PROCESS_PAYOUTS, async () => {
  await OrderPaymentsService.processPayouts();
});

orderPayoutsEmitter.on(
  OrderPayoutsEvents.PROCESS_USER_REFUND,
  async (order: IOrder) => {
    await OrderPaymentsService.processUserRefund(order);
  },
);

export default orderPayoutsEmitter;
