import { Router } from "express";
import {
  getOrders,
  getOrderById,
  updateOrderStatus,
  cancelOrder,
  getOrderTimeline,
  completeOrder,
} from "../controllers/business.outlet.orders.controller";
// import validators here if you have any, e.g.:
import {
  validateGetOrders,
  validateGetOrderById,
  validateUpdateOrder,
  validateDeleteOrder,
  validateUpdateOrderStatus,
  validateCancelOrder,
  validateCompleteOrder,
} from "../../utils/validators/business.outlet.orders.validator";

const router = Router({ mergeParams: true });

// All routes require vendor authentication
// router.use(verifyVendorAuthToken);

// Get all orders for an outlet
router.get("/", validateGetOrders, getOrders);

// Get a single order by ID for a business outlet
router.get("/:orderId", validateGetOrderById, getOrderById);

// Update an order (partial update)
// router.put("/:orderId", validateUpdateOrder, updateOrder);

// Delete (soft delete) an order
// router.delete("/:orderId", validateDeleteOrder, deleteOrder);

// Update the status of an order
router.patch("/:orderId/status", validateUpdateOrderStatus, updateOrderStatus);

// Complete an order
router.patch("/:orderId/complete", validateCompleteOrder, completeOrder);

// Cancel an order
router.patch("/:orderId/cancel", validateCancelOrder, cancelOrder);

// Get order timeline (status changes)
router.get("/:orderId/timeline", getOrderTimeline);

export default router;
