import { Router } from "express";
import {
  listBusinesses,
  verifyBusiness,
  rejectBusiness,
  getBusinessById,
  getBusinessReferralData,
  getBusinessRewardHistory,
  getBusinessBadgeProgress,
  approveManyBusinesses,
  rejectManyBusinesses,
  listBusinessesMinified,
  // updateBusiness,
  // updateBusinessCommission,
} from "../controllers/admin.business.controller";
import {
  getAdminVendorTransactionByID,
  getAdminVendorTransactionStatements,
  exportVendorTransactionsAsCSV,
  withholdVendorTransaction,
  approveVendorPayout,
  adjustVendorPayout,
} from "../controllers/admin.finance.controller";
import { validateAdjustVendorPayout } from "../../utils/validators/admin.finance.validator";
import { PERMISSIONS } from "../../utils/permissions";
import authorizeAdmin from "../middlewares/authorize.admin";
// import {
//   validateUpdateBusiness,
//   validateUpdateBusinessCommission,
// } from "../../utils/validators/admin.business.validator";
import {
  getOutletsByBusiness,
  getOutletsByBusinessMinified,
} from "../controllers/admin.outlet.controller";
import { allBusinessExport } from "../controllers/business.controller";

const router = Router({ mergeParams: true });

// GET /admin/businesses - List all businesses (with filters & pagination)
router.get("/", authorizeAdmin([PERMISSIONS.view.customers]), listBusinesses);
router.get(
  "/minified",
  authorizeAdmin([PERMISSIONS.view.customers]),
  listBusinessesMinified,
);

// GET /admin/businesses/export - Export all businesses as CSV
router.get(
  "/export",
  authorizeAdmin([PERMISSIONS.view.customers]),
  allBusinessExport,
);

router.get(
  "/transactions/export",
  authorizeAdmin([PERMISSIONS.view.earnings]),
  exportVendorTransactionsAsCSV,
);
router.get(
  "/transactions",
  authorizeAdmin([PERMISSIONS.view.earnings]),
  getAdminVendorTransactionStatements,
);
router.get(
  "/transactions/:id",
  authorizeAdmin([PERMISSIONS.view.earnings]),
  getAdminVendorTransactionByID,
);
router.post(
  "/transactions/:id/withhold",
  authorizeAdmin([PERMISSIONS.manage.earnings]),
  withholdVendorTransaction,
);
router.post(
  "/transactions/:id/approve",
  authorizeAdmin([PERMISSIONS.manage.earnings]),
  approveVendorPayout,
);
router.post(
  "/transactions/:transactionId/adjust",
  authorizeAdmin([PERMISSIONS.manage.earnings]),
  validateAdjustVendorPayout,
  adjustVendorPayout,
);

// GET /admin/businesses/:id - Get a single business by id
router.get(
  "/:id",
  authorizeAdmin([PERMISSIONS.view.customers]),
  getBusinessById,
);
router.get(
  "/:id/referrals",
  authorizeAdmin([PERMISSIONS.view.customers]),
  getBusinessReferralData,
);
router.get(
  "/:id/referrals/rewards",
  authorizeAdmin([PERMISSIONS.view.customers]),
  getBusinessRewardHistory,
);
router.get(
  "/:id/referrals/badge-progress",
  authorizeAdmin([PERMISSIONS.view.customers]),
  getBusinessBadgeProgress,
);

router.get(
  "/:businessId/outlets",
  authorizeAdmin([PERMISSIONS.view.customers]),
  getOutletsByBusiness,
);
router.get(
  "/:businessId/outlets/minified",
  authorizeAdmin([PERMISSIONS.view.customers]),
  getOutletsByBusinessMinified,
);

import updateBusinessRoute from "./admin.business.update.route";

router.use("/update", updateBusinessRoute);

router.post(
  "/verify-many",
  authorizeAdmin([PERMISSIONS.manage.customers]),
  approveManyBusinesses,
);
router.post(
  "/reject-many",
  authorizeAdmin([PERMISSIONS.manage.customers]),
  rejectManyBusinesses,
);

// POST /admin/businesses/:businessId/verify - Approve KYC for a business
router.post(
  "/:businessId/verify",
  authorizeAdmin([PERMISSIONS.manage.customers]),
  verifyBusiness,
);

// POST /admin/businesses/:businessId/reject - Reject KYC for a business
router.post(
  "/:businessId/reject",
  authorizeAdmin([PERMISSIONS.manage.customers]),
  rejectBusiness,
);

export default router;
