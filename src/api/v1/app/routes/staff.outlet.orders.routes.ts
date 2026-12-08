import { Router } from "express";
import {
  getOrders,
  getOrderById,
  updateOrderStatus,
  cancelOrder,
  getOrderTimeline,
  completeOrder,
} from "../controllers/staff.outlet.orders.controller";
import {
  validateGetOrders,
  validateGetOrderById,
  validateUpdateOrderStatus,
  validateCancelOrder,
  validateCompleteOrder,
} from "../../utils/validators/staff.outlet.orders.validator";
import { authorize } from "../middlewares/authorize";
import { PERMISSIONS } from "@/api/v1/utils/permissions";

const router = Router({ mergeParams: true });

router.use(authorize([PERMISSIONS.view.orders]));

// List all orders for the assigned outlet
router.get("/", validateGetOrders, getOrders);

router.use("/:orderId", validateGetOrderById);

// Retrieve a single order by ID for the outlet
router.get("/:orderId", getOrderById);

// Get the timeline (status history) of an order
router.get("/:orderId/timeline", getOrderTimeline);

router.use(authorize([PERMISSIONS.manage.orders]));

// Update the status of an order
router.patch("/:orderId/status", validateUpdateOrderStatus, updateOrderStatus);

router.patch("/:orderId/complete", validateCompleteOrder, completeOrder);

// Cancel an order
router.patch("/:orderId/cancel", validateCancelOrder, cancelOrder);

export default router;
