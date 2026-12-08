import { Router } from "express";
import {
  approveDriver,
  approveManyDrivers,
  getDriverById,
  getDrivers,
  getNearbyDrivers,
  rejectDriver,
  toggleSuspendDriver,
  updateDriverData,
  getDriverReferralData,
  getDriverRewardHistory,
  getDriverBadgeProgress,
} from "../controllers/admin.driver.controller";
import { exportDrivers } from "../controllers/drivers.controller";
import {
  validateAdminDriverById,
  validateApproveAdminDriver,
  validateApproveManyAdminDrivers,
  validateGetAdminDrivers,
  validateRejectAdminDriver,
  validateToggleSuspendAdminDriver,
} from "../../utils/validators/admin.driver.validator";
import {
  approvePayout,
  getAdminDriverTransactionByID,
  getAdminDriverTransactionStatements,
  withholdDriverTransaction,
  exportDriverTransactionsAsCSV,
} from "../controllers/admin.finance.controller";
import { PERMISSIONS } from "../../utils/permissions";
import authorizeAdmin from "../middlewares/authorize.admin";

const router = Router({ mergeParams: true });

// Sample Payload: params: lat, lng, radius, limit, page, search
router.get(
  "/nearby",
  authorizeAdmin([PERMISSIONS.view.customers]),
  getNearbyDrivers,
);
router.get(
  "/transactions/export",
  authorizeAdmin([PERMISSIONS.view.earnings]),
  exportDriverTransactionsAsCSV,
);
router.get(
  "/transactions",
  authorizeAdmin([PERMISSIONS.view.earnings]),
  getAdminDriverTransactionStatements,
);
router.get(
  "/transactions/:id",
  authorizeAdmin([PERMISSIONS.view.earnings]),
  getAdminDriverTransactionByID,
);
router.post(
  "/transactions/:id/withhold",
  authorizeAdmin([PERMISSIONS.manage.earnings]),
  withholdDriverTransaction,
);
router.post(
  "/transactions/:id/approve",
  authorizeAdmin([PERMISSIONS.manage.earnings]),
  approvePayout,
);
router.get(
  "/export",
  authorizeAdmin([PERMISSIONS.view.customers]),
  exportDrivers,
);
router.get(
  "/",
  authorizeAdmin([PERMISSIONS.view.customers]),
  validateGetAdminDrivers,
  getDrivers,
);
router.get(
  "/:driverId",
  authorizeAdmin([PERMISSIONS.view.customers]),
  validateAdminDriverById,
  getDriverById,
);
router.get(
  "/:driverId/referrals",
  authorizeAdmin([PERMISSIONS.view.customers]),
  validateAdminDriverById,
  getDriverReferralData,
);
router.get(
  "/:driverId/referrals/rewards",
  validateAdminDriverById,
  getDriverRewardHistory,
);
router.get(
  "/:driverId/referrals/badge-progress",
  validateAdminDriverById,
  getDriverBadgeProgress,
);

router.patch(
  "/approve-many",
  authorizeAdmin([PERMISSIONS.manage.customers]),
  validateApproveManyAdminDrivers,
  approveManyDrivers,
);
router.patch(
  "/:driverId/approve",
  authorizeAdmin([PERMISSIONS.manage.customers]),
  validateApproveAdminDriver,
  approveDriver,
);
router.patch(
  "/:driverId/reject",
  authorizeAdmin([PERMISSIONS.manage.customers]),
  validateRejectAdminDriver,
  rejectDriver,
);
router.patch(
  "/:driverId/suspend",
  authorizeAdmin([PERMISSIONS.manage.customers]),
  validateToggleSuspendAdminDriver,
  toggleSuspendDriver,
);
router.patch(
  "/:driverId/update",
  authorizeAdmin([PERMISSIONS.manage.customers]),
  validateAdminDriverById,
  updateDriverData,
);

export default router;
