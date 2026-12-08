import { Router } from "express";
import {
  getOrderMetrics,
  getOrdersAdmin,
  getOrdersByIdAdmin,
  assignRider,
  searchRider,
  refundOrder,
  cancelDelivery,
  cancelOrderByAdmin,
  completeOrderByAdmin,
} from "../controllers/admin.order.controller";
import {
  validateAssignRider,
  validateCancelOrderByAdmin,
  validateGetDeliveryByIdAdmin,
  validateGetOrderByIdAdmin,
  validateGetOrderMetrics,
  validateGetOrdersAdmin,
  validateCompleteOrderByAdmin,
} from "../../utils/validators/admin.order.validator";
import { PERMISSIONS } from "../../utils/permissions";
import authorizeAdmin from "../middlewares/authorize.admin";

const router = Router({ mergeParams: true });

router.get(
  "/metrics",
  authorizeAdmin([PERMISSIONS.view.orders]),
  validateGetOrderMetrics,
  getOrderMetrics,
);
router.get(
  "/",
  authorizeAdmin([PERMISSIONS.view.orders]),
  validateGetOrdersAdmin,
  getOrdersAdmin,
);
router.get(
  "/:orderId",
  authorizeAdmin([PERMISSIONS.view.orders]),
  validateGetOrderByIdAdmin,
  getOrdersByIdAdmin,
);

// Sample Payload: { "driverId": "64f..." }
router.post(
  "/:orderId/assign-rider",
  authorizeAdmin([PERMISSIONS.manage.orders]),
  validateAssignRider,
  assignRider,
);

// Sample Payload: {}
router.post(
  "/:orderId/search-rider",
  authorizeAdmin([PERMISSIONS.manage.orders]),
  validateGetOrderByIdAdmin,
  searchRider,
);

router.post(
  "/:orderId/refund",
  authorizeAdmin([PERMISSIONS.manage.earnings]),
  validateGetOrderByIdAdmin,
  refundOrder,
);

router.post(
  "/:orderId/cancel",
  authorizeAdmin([PERMISSIONS.manage.orders]),
  validateCancelOrderByAdmin,
  cancelOrderByAdmin,
);

router.patch(
  "/:orderId/delivery/:deliveryId/cancel",
  authorizeAdmin([PERMISSIONS.manage.orders]),
  validateGetDeliveryByIdAdmin,
  cancelDelivery,
);

router.post(
  "/:orderId/complete",
  authorizeAdmin([PERMISSIONS.manage.orders]),
  validateCompleteOrderByAdmin,
  completeOrderByAdmin,
);

export default router;
