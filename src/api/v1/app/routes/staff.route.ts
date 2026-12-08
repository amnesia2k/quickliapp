import { Router } from "express";
import {
  validateLoginStaff,
  validateRefreshStaffAuthToken,
  validateRequestStaffPasswordReset,
  validateResetStaffPassword,
  validateUpdateStaff,
  validateUpdateStaffNotificationPreferences,
} from "../../utils/validators/staff.validator";
import {
  loginStaff,
  refreshStaffAuthToken,
  requestStaffPasswordReset,
  resetStaffPassword,
  updateStaff,
  updateStaffNotificationPreferences,
} from "../controllers/staff.controller";
import {
  verifyRefreshAuthStateByTokenQuery,
  verifyStaffAuthToken,
} from "../middlewares/auth.middleware";
import { getStaffById } from "../controllers/staff.controller";
import StaffService from "../../services/staff/staff.service";
import outletRatingsRouter from "./staff.outlet.ratings.route";

const router = Router({ mergeParams: true });

router.post("/auth/login", validateLoginStaff, loginStaff);
router.post(
  "/auth/request-password-reset",
  validateRequestStaffPasswordReset,
  requestStaffPasswordReset,
);
router.post(
  "/auth/reset-password",
  validateResetStaffPassword,
  resetStaffPassword,
);

router.post(
  "/auth/refresh-token",
  validateRefreshStaffAuthToken,
  verifyRefreshAuthStateByTokenQuery(StaffService),
  refreshStaffAuthToken,
);

router.use(verifyStaffAuthToken);

router.patch("/", validateUpdateStaff, updateStaff);
router.patch(
  "/notifications",
  validateUpdateStaffNotificationPreferences,
  updateStaffNotificationPreferences,
);
router.get("/my-profile", getStaffById);

import outletRouter from "./staff.outlets.routes";
import productsRouter from "./staff.product.routes";
import categoryRouter from "./staff.category.routes";
import staffRouter from "./staff.outlet.support.routes";
import outletAnalyticsRouter from "./staff.outlet.analytics.route";
import outletEarnings from "./staff.outlet.earnings.routes";
import { verifyStaffAssignedToOutlet } from "../controllers/staff.outlet.controller";
import staffNotificationsRouter from "./staff.notifications.route";

router.use(verifyStaffAssignedToOutlet);

router.use("/outlets", outletRouter);
router.use("/earnings", outletEarnings);
router.use("/products", productsRouter);
router.use("/categories", categoryRouter);
router.use("/support", staffRouter);
router.use("/ratings", outletRatingsRouter);
router.use("/analytics", outletAnalyticsRouter);
router.use("/notifications", staffNotificationsRouter);

export default router;
