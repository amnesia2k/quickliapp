import { Router } from "express";
import {
  getUserById,
  getUserOrderHistory,
  getUserReferralData,
  getUserRewardHistory,
  getUserBadgeProgress,
  listUsers,
  toggleInfluencerMode,
  customizeReferralCode,
} from "../controllers/admin.user.controller";
import { exportUsers } from "../controllers/user.controller";
import {
  approveRefund,
  getAdminUserTransactionByID,
  getAdminUserTransactionStatements,
  getPendingRefundRequests,
  getRefundMetrics,
  exportUserTransactionsAsCSV,
  adjustUserBalance,
  partialRefundUser,
} from "../controllers/admin.finance.controller";
import {
  validateAdjustUserBalance,
  validatePartialRefundUser,
} from "../../utils/validators/admin.finance.validator";
import {
  validateToggleInfluencerMode,
  validateCustomizeReferralCode,
} from "../../utils/validators/admin.user.validator";
import { PERMISSIONS } from "../../utils/permissions";
import authorizeAdmin from "../middlewares/authorize.admin";

const router = Router({ mergeParams: true });

router.get("/", authorizeAdmin([PERMISSIONS.view.customers]), listUsers);
router.get(
  "/export",
  authorizeAdmin([PERMISSIONS.view.customers]),
  exportUsers,
);
router.get(
  "/metrics",
  authorizeAdmin([PERMISSIONS.view.earnings]),
  getRefundMetrics,
);
router.get(
  "/transactions/export",
  authorizeAdmin([PERMISSIONS.view.earnings]),
  exportUserTransactionsAsCSV,
);
router.get(
  "/transactions",
  authorizeAdmin([PERMISSIONS.view.earnings]),
  getAdminUserTransactionStatements,
);
router.get(
  "/transactions/:id",
  authorizeAdmin([PERMISSIONS.view.earnings]),
  getAdminUserTransactionByID,
);
router.get(
  "/refunds/pending",
  authorizeAdmin([PERMISSIONS.view.earnings]),
  getPendingRefundRequests,
);
router.post(
  "/refund/:orderId/approve",
  authorizeAdmin([PERMISSIONS.manage.earnings]),
  approveRefund,
);

router.post(
  "/refund/:orderId/partial",
  authorizeAdmin([PERMISSIONS.manage.earnings]),
  validatePartialRefundUser,
  partialRefundUser,
);
router.post(
  "/:userId/adjust-balance",
  authorizeAdmin([PERMISSIONS.manage.earnings]),
  validateAdjustUserBalance,
  adjustUserBalance,
);
router.post(
  "/:userId/influencer-mode",
  authorizeAdmin([PERMISSIONS.manage.customers]),
  validateToggleInfluencerMode,
  toggleInfluencerMode,
);
router.post(
  "/:userId/referral-code",
  authorizeAdmin([PERMISSIONS.manage.customers]),
  validateCustomizeReferralCode,
  customizeReferralCode,
);
router.get(
  "/:userId",
  authorizeAdmin([PERMISSIONS.view.customers]),
  getUserById,
);
router.get(
  "/:userId/orders",
  authorizeAdmin([PERMISSIONS.view.customers]),
  getUserOrderHistory,
);
router.get(
  "/:userId/referrals",
  authorizeAdmin([PERMISSIONS.view.customers]),
  getUserReferralData,
);
router.get(
  "/:userId/referrals/rewards",
  authorizeAdmin([PERMISSIONS.view.customers]),
  getUserRewardHistory,
);
router.get(
  "/:userId/referrals/badge-progress",
  authorizeAdmin([PERMISSIONS.view.customers]),
  getUserBadgeProgress,
);

export default router;
