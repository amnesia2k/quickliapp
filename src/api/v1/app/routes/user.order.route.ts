import { Router } from "express";
import {
  getUserOrder,
  getUserOrders,
  cancelUserOrder,
} from "../controllers/user.order.controller";
import { validateUserOrderCancel } from "../../utils/validators/user.order.validator";

const router = Router();

// Get all orders for a user (user-facing)
router.get("/", getUserOrders);

// Get a single order by orderId (user-facing)
router.get("/:orderId", getUserOrder);

router.patch("/:orderId/cancel", validateUserOrderCancel, cancelUserOrder);

// Update an order by orderId (user-facing)
// router.patch("/:orderId", updateUserOrder);

export default router;
