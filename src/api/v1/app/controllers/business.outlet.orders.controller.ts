import { Request, Response } from "express";
import OrderService from "../../services/order/order.service";
import respond from "../../utils/respond";

/**
 * Get all orders for an outlet under a business.
 * @route GET /api/v1/business/:businessId/outlets/:outletId/orders
 */
export const getOrders = async (req: Request, res: Response) => {
  const { businessId, outletId } = req.params;
  const { page, limit, status, sort, search } = req.query;

  const orders = await OrderService.getOrders({
    businessId,
    outletId,
    status: status as any,
    search: typeof search === "string" ? search : undefined,
    page: page ? Number(page) : 1,
    limit: limit ? Number(limit) : 20,
    sort: sort || undefined,
  });

  respond(res, 200, "Orders retrieved successfully", orders);
};

/**
 * Get a single order by ID for a business outlet.
 * @route GET /api/v1/business/:businessId/outlets/:outletId/orders/:orderId
 */
export const getOrderById = async (req: Request, res: Response) => {
  const { orderId, outletId } = req.params;

  const order = await OrderService.getOrderByIdAndOutlet(orderId, outletId);
  if (!order) {
    return respond(res, 404, "Order not found");
  }

  respond(res, 200, "Order retrieved successfully", order);
};

// /**
//  * Update an order (partial update).
//  * @route PUT /api/v1/business/:businessId/outlets/:outletId/orders/:orderId
//  */
// export const updateOrder = async (req: Request, res: Response) => {
//   const { orderId } = req.params;
//   const updateData = req.body;

//   const order = await OrderService.updateOrder(orderId, updateData);
//   if (!order) {
//     return respond(res, 404, "Order not found");
//   }

//   respond(res, 200, "Order updated successfully", order);
// };

// /**
//  * Delete (soft delete) an order.
//  * @route DELETE /api/v1/business/:businessId/outlets/:outletId/orders/:orderId
//  */
// export const deleteOrder = async (req: Request, res: Response) => {
//   const { orderId } = req.params;
//   const deletedOrder = await OrderService.deleteOrder(orderId);
//   if (!deletedOrder) {
//     return respond(res, 404, "Order not found");
//   }

//   respond(res, 200, "Order deleted successfully", deletedOrder);
// };

/**
 * Update the status of an order.
 * @route PATCH /api/v1/business/:businessId/outlets/:outletId/orders/:orderId/status
 */
export const updateOrderStatus = async (req: Request, res: Response) => {
  const { orderId, outletId } = req.params;
  const { status } = req.body;

  const updatedOrder = await OrderService.updateOrderStatusByOutlet(
    orderId,
    outletId,
    {
      status,
    },
  );
  if (!updatedOrder) {
    return respond(res, 404, "Order not found");
  }

  respond(res, 200, "Order status updated successfully", updatedOrder);
};

/**
 * Complete an order.
 * @route PATCH /api/v1/business/:businessId/outlets/:outletId/orders/:orderId/complete
 */
export const completeOrder = async (req: Request, res: Response) => {
  const { orderId, outletId } = req.params;
  const { code } = req.body;

  const completedOrder = await OrderService.completeOrderByOutlet(
    orderId,
    outletId,
    {
      code,
    },
  );

  respond(res, 200, "Order completed successfully", completedOrder);
};

/**
 * Cancel an order.
 * @route PATCH /api/v1/business/:businessId/outlets/:outletId/orders/:orderId/cancel
 * @body { canceledBy: string, cancelationReason: string }
 */
export const cancelOrder = async (req: Request, res: Response) => {
  const { orderId, outletId } = req.params;
  const { cancelationReason } = req.body;

  const canceledOrder = await OrderService.cancelOrderByOutlet(
    orderId,
    outletId,
    {
      canceledBy: "vendor",
      cancelationReason,
    },
  );
  if (!canceledOrder) {
    return respond(res, 404, "Order not found");
  }

  respond(res, 200, "Order canceled successfully", canceledOrder);
};

/**
 * Get order timeline (status changes).
 * @route GET /api/v1/business/:businessId/outlets/:outletId/orders/:orderId/timeline
 */
export const getOrderTimeline = async (req: Request, res: Response) => {
  const { orderId } = req.params;
  const timeline = await OrderService.getOrderTimeline(orderId);

  respond(res, 200, "Order timeline retrieved successfully", timeline);
};
