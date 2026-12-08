import { Router } from "express";
import {
  getAdminNotifications,
  markAdminNotificationsAsRead,
} from "../controllers/admin.notifications.controller";
import {
  validateGetNotifications,
  validateMarkNotificationsAsRead,
} from "../../utils/validators/notifications.validator";

const router = Router();

router.get("/", validateGetNotifications, getAdminNotifications);
router.patch(
  "/mark-read",
  validateMarkNotificationsAsRead,
  markAdminNotificationsAsRead,
);

export default router;
