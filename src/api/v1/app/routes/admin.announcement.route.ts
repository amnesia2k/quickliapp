import { Router } from "express";
import {
  broadcastAnnouncement,
  getLocations,
} from "../controllers/admin.announcement.controller";
import {
  validateBroadcastAnnouncement,
  validateGetLocations,
} from "../../utils/validators/admin.announcement.validator";
import { PERMISSIONS } from "../../utils/permissions";
import authorizeAdmin from "../middlewares/authorize.admin";

const router = Router();

router.post(
  "/",
  authorizeAdmin([PERMISSIONS.manage.customers]),
  validateBroadcastAnnouncement,
  broadcastAnnouncement,
);

router.get(
  "/locations",
  authorizeAdmin([PERMISSIONS.manage.customers]),
  validateGetLocations,
  getLocations,
);

export default router;
