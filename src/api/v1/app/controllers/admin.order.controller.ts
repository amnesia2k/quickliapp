import { Request, Response } from "express";
import respond from "../../utils/respond";
import AdminOrderService from "../../services/admin/orders/admin.orders.service";
import RideRequestService from "../../services/riderequests/riderequests.service";

/**
 * Gets all orders metrics for admin.
 */
export const getOrderMetrics = async (req: Request, res: Response) => {
  const data = await AdminOrderService.getMetrics();
  respond(res, 200, "Order metrics retrieved successfully", data);
};

/**
 * List all orders with filters and pagination for admin.
 * Accepts query params for filters: statusTab, page, limit.
 */
export const getOrdersAdmin = async (req: Request, res: Response) => {
  const params = {
    status: typeof req.query.status === "string" ? req.query.status : undefined,
    page: req.query.page ? parseInt(req.query.page as string, 10) : 1,
    limit: req.query.limit ? parseInt(req.query.limit as string, 10) : 20,
    search: typeof req.query.search === "string" ? req.query.search : undefined,
  };

  const data = await AdminOrderService.getOrdersByStatus(params);
  respond(res, 200, "Orders retrieved successfully", data);
};

/**
 * List single order with _id for admin.
 * Accepts _id as query params.
 */
export const getOrdersByIdAdmin = async (req: Request, res: Response) => {
  const orderId = req.params.orderId;

  const data = await AdminOrderService.getOrderDetailsById(orderId);
  respond(res, 200, "Order retrieved successfully", data);
};

/**
 * Assign a rider to an order manually.
 */
export const assignRider = async (req: Request, res: Response) => {
  const { orderId } = req.params;
  const { driverId } = req.body;

  const data = await RideRequestService.sendRequestToDriver(orderId, driverId);
  respond(res, 200, data.message);
};

/**
 * Trigger manual rider search for an order.
 */
export const searchRider = async (req: Request, res: Response) => {
  const { orderId } = req.params;

  const data = await RideRequestService.manualOrderSearch(orderId);
  respond(res, 200, data.message);
};

/**
 * Refund an order manually.
 */
export const refundOrder = async (req: Request, res: Response) => {
  const { orderId } = req.params;

  const data = await AdminOrderService.refundOrder(orderId);
  respond(res, 200, data.message);
};

/**
 * Cancel an order manually.
 */
export const cancelOrderByAdmin = async (req: Request, res: Response) => {
  const { orderId } = req.params;
  const params = req.body;

  const data = await AdminOrderService.cancelOrderByAdmin(
    req.user._id,
    orderId,
    params,
  );
  respond(res, 200, "Order canceled successfully", data);
};

/**
 * Cancel delivery manually.
 */
export const cancelDelivery = async (req: Request, res: Response) => {
  const { orderId, deliveryId } = req.params;

  const data = await AdminOrderService.cancelDelivery(orderId, deliveryId);
  respond(res, 200, "Delivery canceled successfully", data);
};

/**
 * Complete an order manually.
 */
export const completeOrderByAdmin = async (req: Request, res: Response) => {
  const { orderId } = req.params;
  const params = req.body;

  const data = await AdminOrderService.completeOrderByAdmin(orderId, params);
  respond(res, 200, "Order completed successfully", data);
};
