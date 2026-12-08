import { Router } from "express";
import {
  getDriverNotifications,
  markDriverNotificationsAsRead,
} from "../controllers/driver.notifications.controller";
import {
  validateGetNotifications,
  validateMarkNotificationsAsRead,
} from "../../utils/validators/notifications.validator";

const router = Router();

router.get("/", validateGetNotifications, getDriverNotifications);
router.patch(
  "/mark-read",
  validateMarkNotificationsAsRead,
  markDriverNotificationsAsRead,
);

export default router;
