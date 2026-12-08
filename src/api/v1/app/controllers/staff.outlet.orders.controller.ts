import { Request, Response } from "express";
import OrderService from "../../services/order/order.service";
import respond from "../../utils/respond";
import { CustomError } from "../../utils";

/**
 * STAFF: List all orders for your assigned outlet.
 * @route GET /api/v1/staff/outlets/orders
 * @access Staff (Outlet)
 * @query page, limit, status, sort
 */
export const getOrders = async (req: Request, res: Response) => {
  const { businessId, outletId } = req.user;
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
 * STAFF: Retrieve a single order by ID for your outlet.
 * @route GET /api/v1/staff/outlets/orders/:orderId
 * @access Staff (Outlet)
 * @param orderId The ID of the order
 */
export const getOrderById = async (req: Request, res: Response) => {
  const { outletId } = req.user;
  const { orderId } = req.params;

  const order = await OrderService.getOrderByIdAndOutlet(orderId, outletId);
  if (!order) {
    return respond(res, 404, "Order not found");
  }

  respond(res, 200, "Order retrieved successfully", order);
};

/**
 * STAFF: Update the status of an order.
 * @route PATCH /api/v1/staff/outlets/orders/:orderId/status
 * @access Staff (Outlet)
 * @body { status: string }
 */
export const updateOrderStatus = async (req: Request, res: Response) => {
  const { outletId } = req.user;
  const { orderId } = req.params;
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

export const completeOrder = async (req: Request, res: Response) => {
  const { outletId } = req.user;
  const { orderId } = req.params;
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
 * STAFF: Cancel an order for your outlet.
 * @route PATCH /api/v1/staff/outlets/orders/:orderId/cancel
 * @access Staff (Outlet)
 * @body { cancelationReason: string }
 */
export const cancelOrder = async (req: Request, res: Response) => {
  const { outletId } = req.user;
  const { orderId } = req.params;
  const { cancelationReason } = req.body;

  const canceledOrder = await OrderService.cancelOrderByOutlet(
    orderId,
    outletId,
    {
      canceledBy: "vendor",
      cancelationReason,
    },
  );

  respond(res, 200, "Order canceled successfully", canceledOrder);
};

/**
 * STAFF: Get the timeline (status history) of an order.
 * @route GET /api/v1/staff/outlets/orders/:orderId/timeline
 * @access Staff (Outlet)
 * @param orderId The ID of the order
 */
export const getOrderTimeline = async (req: Request, res: Response) => {
  const { orderId } = req.params;
  const timeline = await OrderService.getOrderTimeline(orderId);

  respond(res, 200, "Order timeline retrieved successfully", timeline);
};
