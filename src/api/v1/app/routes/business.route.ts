import { Router } from "express";
import {
  setupBusinessInfo,
  setupKycDetails,
  updateVerificationStep,
  setupBankDetails,
  updateBusinessDetails,
  getBusinessesByVendorId,
  getVendorBusiness,
  verifyBusinessOwnership,
  generateContract,
  signContract,
  updateNotificationPreferences,
  downloadContract,
} from "../controllers/business.controller";
import {
  verifyAuthToken,
  verifyVendorAuthToken,
} from "../middlewares/auth.middleware";
import {
  validateBusinessOperations,
  validateGenerateContract,
  validateOutletOperations,
  validateSetupBankDetails,
  validateSetupBusinessInfo,
  validateSetupKycDetails,
  validateUpdateBusinessDetails,
  validateUpdateVerificationStep,
  validateUpdateNotificationPreferences,
  validateDownloadContract,
} from "../../utils/validators/business.validator";
import { useUploadFile } from "../../services/uploads/s3";

const router = Router();

router.use(verifyVendorAuthToken);

// POST: Setup or update business info (phase 1 onboarding)
router.post(
  "/onboarding/setup-business-info",
  validateSetupBusinessInfo,
  setupBusinessInfo,
);

// POST: Setup KYC details for a business
router.post(
  "/onboarding/setup-kyc-details",
  validateSetupKycDetails,
  setupKycDetails,
);

// PATCH: Update verification step for a business
router.patch(
  "/onboarding/update-verification-step",
  validateUpdateVerificationStep,
  updateVerificationStep,
);

// POST: Setup or update bank details for a business
router.post(
  "/onboarding/setup-bank-details",
  validateSetupBankDetails,
  setupBankDetails,
);

// POST: Generate contract for a business
router.post("/generate-contract", validateGenerateContract, generateContract);

// POST: Download contract for a business
router.post("/download-contract", validateDownloadContract, downloadContract);

// POST: Sign contract for a business (with file upload)
router.post("/sign-contract", useUploadFile, signContract);

// PATCH: Update general business details (excluding KYC and bank info)
router.post("/update", validateUpdateBusinessDetails, updateBusinessDetails);

// GET: Get all businesses for the current vendor
router.get("/all", getBusinessesByVendorId);

router.get("/", getVendorBusiness);

router.patch(
  "/:businessId/notifications",
  validateUpdateNotificationPreferences,
  updateNotificationPreferences,
);

import categoryRouter from "./business.category.routes";
import bankaccountRouter from "./business.outlet.bankaccount.routes";
import staffRouter from "./business.staff.route";
import outletsRouter from "./business.outlet.route";
import productsRouter from "./business.product.routes";
import orderRouter from "./business.outlet.orders.routes";
import outletRatingsRouter from "./bussiness.outlet.ratings.route";
import outletSupportRouter from "./business.outlet.support.routes";
import outletEarningsRouter from "./business.outlet.earnings.routes";
import outletNotificationsRouter from "./business.outlet.notifications.route";
import businessAnalyticsRouter from "./business.analytics.route";
import outletAnalyticsRouter from "./business.outlet.analytics.route";
import permissionRouter from "./business.permission.route";
import { verifyOutletOwnership } from "../controllers/business.outlets.controller";
import businessPromotionsRouter from "./business.promotions.route";

router.use(
  "/:businessId",
  validateBusinessOperations,
  verifyBusinessOwnership,
  (req, res, next) => next(),
);

router.use("/:businessId/analytics", businessAnalyticsRouter);
router.use("/:businessId/staff", staffRouter);
router.use("/:businessId/outlets", outletsRouter);

router.use("/:businessId/promotions", businessPromotionsRouter);

router.use(
  "/:businessId/outlets/:outletId",
  validateOutletOperations,
  verifyOutletOwnership,
  (req, res, next) => next(),
);

router.use("/:businessId/outlets/:outletId/analytics", outletAnalyticsRouter);

router.use("/:businessId/outlets/:outletId/products", productsRouter);
router.use("/:businessId/outlets/:outletId/categories", categoryRouter);
router.use("/:businessId/outlets/:outletId/bank-accounts", bankaccountRouter);
router.use("/:businessId/outlets/:outletId/orders", orderRouter);
router.use("/:businessId/outlets/:outletId/ratings", outletRatingsRouter);
router.use("/:businessId/outlets/:outletId/support", outletSupportRouter);
router.use(
  "/:businessId/outlets/:outletId/notifications",
  outletNotificationsRouter,
);
router.use("/:businessId/outlets/:outletId/earnings", outletEarningsRouter);
router.use("/:businessId/roles", permissionRouter);

export default router;
