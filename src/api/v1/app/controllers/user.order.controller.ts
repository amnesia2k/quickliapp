import { Request, Response } from "express";
import OrderService from "../../services/order/order.service";
import respond from "../../utils/respond";
import mongoose from "mongoose";
import Order from "../../models/Order.model";
import { CustomError } from "../../utils";

/**
 * Create a new order (user-facing)
 * @route POST /api/v1/user/orders
 */
export const createUserOrder = async (req: Request, res: Response) => {
  const order = await OrderService.createOrder({
    userId: req.user._id,
    ...req.body,
  });
  respond(res, 201, "Order created successfully.", order);
};

/**
 * Get a single order by orderId (user-facing)
 * @route GET /api/v1/user/orders/:orderId
 */
export const getUserOrder = async (req: Request, res: Response) => {
  const { orderId } = req.params;
  const order = await OrderService.getOrderByOrderIdExtended(orderId);
  if (!order) {
    return respond(res, 404, "Order not found");
  }
  respond(res, 200, "Order fetched successfully.", order);
};

/**
 * Update an order by orderId (user-facing)
 * @route PATCH /api/v1/user/orders/:orderId
 */
export const updateUserOrder = async (req: Request, res: Response) => {
  const { orderId } = req.params;
  const order = await OrderService.getOrderByOrderId(orderId);
  if (!order) {
    return respond(res, 404, "Order not found");
  }
  // order._id is always defined if order exists
  const updatedOrder = await OrderService.updateOrder(
    order!._id!.toString(),
    req.body,
  );
  respond(res, 200, "Order updated successfully.", updatedOrder);
};

export const cancelUserOrder = async (req: Request, res: Response) => {
  const { orderId } = req.params;
  const { cancelationReason } = req.body;

  const order = await OrderService.getOrderByOrderId(orderId);
  if (!order) {
    return respond(res, 404, "Order not found");
  }

  const statuses = ["awaiting"];
  if (!statuses.includes(order.status))
    throw new CustomError("You cannot cancel this order", 406);

  const updatedOrder = await OrderService.cancelOrder(order.id, {
    canceledBy: "user",
    cancelationReason,
  });

  respond(res, 200, "Order Canceled", updatedOrder);
};

/**
 * Get all orders for a user (user-facing)
 * @route GET /api/v1/user/orders
 */
export const getUserOrders = async (req: Request, res: Response) => {
  // Assume userId is available in req.user or as a query param
  const userId = req.user?._id || req.query.userId;
  if (!userId || !mongoose.Types.ObjectId.isValid(userId)) {
    return respond(res, 400, "Invalid or missing userId");
  }
  const params: any = { ...req.query, userId };
  const orders = await OrderService.getUserOrders(params);
  respond(res, 200, "Orders fetched successfully.", orders);
};
