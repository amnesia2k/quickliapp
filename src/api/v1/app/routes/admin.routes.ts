import { Router } from "express";
import {
  inviteAdmin,
  loginAdmin,
  requestAdminPasswordReset,
  refreshAdminAuthToken,
  getAdminProfile,
  getAdminById,
  setupAdminAccount,
  updateAdmin,
  coldInviteAdmin,
  resetAdminPassword,
  getAdminSummary,
  listAdmins,
  updateAdminById,
  deactivateAdmin,
  reactivateAdmin,
} from "../controllers/admin.controller";

// Import validators
import {
  validateInviteAdmin,
  validateLoginAdmin,
  validateRequestAdminPasswordReset,
  validateRefreshAdminAuthToken,
  validateUpdateAdmin,
  validateColdInviteAdmin,
  validateResetPassword,
} from "../../utils/validators/admin.validators";
import {
  verifyAdminAuthToken,
  verifyRefreshAuthStateByTokenQuery,
} from "../middlewares/auth.middleware";
import { PERMISSIONS } from "../../utils/permissions";
import authorizeAdmin from "../middlewares/authorize.admin";
import AdminService from "../../services/admin/admin.service";
import adminBusinessRouter from "./admin.business.route";
import adminOrderRouter from "./admin.order.route";
import adminDriverRouter from "./admin.driver.route";
import supportRouter from "./admin.support.routes";
import adminUserRouter from "./admin.user.route";
import shareThought from "./admin.thought.route";
import adminAdvert from "./admin.advert.route";
import adminProductsRouter from "./admin.product.route";
import adminSettingsRouter from "./settings.routes";
import adminActivityLogRouter from "./admin.activitylog.route";
import adminPermissionsRouter from "./admin.permissions.routes";
import adminFinanceRouter from "./admin.finance.route";
import adminNotificationsRouter from "./admin.notifications.route";
import adminCategory from "./admin.category.route";
import adminOutlet from "./admin.outlet.route";
import adminAccountsRouter from "./admin.accounts.route";
import adminPlatformRouter from "./admin.platform.transactions.route";
import adminAnnouncementRouter from "./admin.announcement.route";
import adminReferralRouter from "./admin.referral.route";
import adminAnalyticsRouter from "./admin.analytics.route";

const router = Router({ mergeParams: true });

// Invite an admin
router.post("/cold-invite", validateColdInviteAdmin, coldInviteAdmin);

// Login admin
router.post("/auth/login", validateLoginAdmin, loginAdmin);

// Request password reset
router.post(
  "/auth/password/reset/request",
  validateRequestAdminPasswordReset,
  requestAdminPasswordReset,
);

// Request password reset
router.post("/auth/password/reset", validateResetPassword, resetAdminPassword);

// Reset password (expected to handle code + new password in controller/service)
router.post(
  "/auth/token/refresh",
  validateRefreshAdminAuthToken,
  verifyRefreshAuthStateByTokenQuery(AdminService),
  refreshAdminAuthToken,
);

router.use(verifyAdminAuthToken);

router.post(
  "/invite",
  authorizeAdmin([PERMISSIONS.manage.staff]),
  validateInviteAdmin,
  inviteAdmin,
);

// List all admins
router.get("/", authorizeAdmin([PERMISSIONS.view.staff]), listAdmins);

// Get current admin profile
router.get("/my-profile", getAdminProfile);

// Setup current admin account
router.put("/setup", validateUpdateAdmin, setupAdminAccount);

// Update current admin (self)
router.put("/update", validateUpdateAdmin, updateAdmin);

// Dashboard overview
router.get("/overview", getAdminSummary);

// Analytics & Reports
router.use("/analytics", adminAnalyticsRouter);

// Sub-routers
router.use("/businesses", adminBusinessRouter);
router.use("/support", supportRouter);
router.use("/advert", adminAdvert);
router.use("/orders", adminOrderRouter);
router.use("/drivers", adminDriverRouter);
router.use("/users", adminUserRouter);
router.use("/products", adminProductsRouter);
router.use("/settings", adminSettingsRouter);
router.use("/finance", adminFinanceRouter);
router.use("/roles", adminPermissionsRouter);
router.use("/notifications", adminNotificationsRouter);
router.use("/accounts", adminAccountsRouter);
router.use("/announcements", adminAnnouncementRouter);
router.use("/share", shareThought);
router.use("/category", adminCategory);
router.use("/outlets", adminOutlet);
router.use("/platform", adminPlatformRouter);
router.use("/referrals", adminReferralRouter);
router.use("/activity-logs", adminActivityLogRouter);

// Get admin profile by id
router.get("/:id", authorizeAdmin([PERMISSIONS.view.staff]), getAdminById);

// Update admin details (others)
router.put(
  "/:id",
  authorizeAdmin([PERMISSIONS.manage.staff]),
  validateUpdateAdmin,
  updateAdminById,
);

router.patch(
  "/:id/deactivate",
  authorizeAdmin([PERMISSIONS.manage.staff]),
  deactivateAdmin,
);

router.patch(
  "/:id/reactivate",
  authorizeAdmin([PERMISSIONS.manage.staff]),
  reactivateAdmin,
);

export default router;
