import { Router } from "express";
import {
  getActivityLogs,
  getActivityLogDetails,
} from "../controllers/admin.activitylog.controller";
import authorizeAdmin from "../middlewares/authorize.admin";
import { PERMISSIONS } from "../../utils/permissions";

const router = Router({ mergeParams: true });

router.get("/", authorizeAdmin([PERMISSIONS.view.staff]), getActivityLogs);

router.get(
  "/:id",
  authorizeAdmin([PERMISSIONS.view.staff]),
  getActivityLogDetails,
);

export default router;
