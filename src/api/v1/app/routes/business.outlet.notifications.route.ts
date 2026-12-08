import { Router } from "express";
import {
  getOutletNotifications,
  markOutletNotificationsAsRead,
} from "../controllers/business.outlet.notifications.controller";
import {
  validateGetNotifications,
  validateMarkNotificationsAsRead,
} from "../../utils/validators/notifications.validator";

const router = Router({ mergeParams: true });

router.get("/", validateGetNotifications, getOutletNotifications);
router.patch(
  "/mark-read",
  validateMarkNotificationsAsRead,
  markOutletNotificationsAsRead,
);

export default router;
