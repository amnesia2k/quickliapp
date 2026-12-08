import { Router } from "express";
import {
  getStaffOutletNotifications,
  markStaffOutletNotificationsAsRead,
} from "../controllers/staff.notifications.controller";
import {
  validateGetNotifications,
  validateMarkNotificationsAsRead,
} from "../../utils/validators/notifications.validator";

const router = Router();

router.get("/", validateGetNotifications, getStaffOutletNotifications);
router.patch(
  "/mark-read",
  validateMarkNotificationsAsRead,
  markStaffOutletNotificationsAsRead,
);

export default router;
