import { Router } from "express";
import {
  getUserNotifications,
  markUserNotificationsAsRead,
} from "../controllers/user.notifications.controller";
import {
  validateGetNotifications,
  validateMarkNotificationsAsRead,
} from "../../utils/validators/notifications.validator";

const router = Router();

router.get("/", validateGetNotifications, getUserNotifications);
router.patch(
  "/mark-read",
  validateMarkNotificationsAsRead,
  markUserNotificationsAsRead,
);

export default router;
