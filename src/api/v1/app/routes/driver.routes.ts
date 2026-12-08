import { Router } from "express";
import {
  signupDriver,
  verifyMobile,
  verifyEmail,
  requestResendOtpForMobile,
  requestResendOtpForEmail,
  loginDriver,
  getProfile,
  updateUser,
  setupAccount,
  verifyUpdateEmail,
  verifyUpdatePhone,
  refreshDriverAuthToken,
  requestPasswordReset,
  resetPassword,
  onboardVehicle,
  deactivateDriver,
  changePhone,
  changeEmail,
} from "../controllers/drivers.controller";
import {
  validateSignupDriver,
  validateLoginDriver,
  validateVerifyEmail,
  validateVerifyMobile,
  validateRequestOtpForEmailUpdate,
  validateRequestOtpForMobileUpdate,
  validateUpdateUser,
  validateSetupAccount,
  validateVerifyUpdateEmail,
  validateVerifyUpdatePhone,
  validateRefreshDriverAuthToken,
  validateRequestPasswordReset,
  validateResetPassword,
  validateOnboardVehicle,
  validateAuthChangeEmail,
  validateAuthChangeMobile,
} from "../../utils/validators/driver.validator";
import {
  verifyDriverAuthToken,
  verifyRefreshAuthStateByTokenQuery,
} from "../middlewares/auth.middleware";

import DriverService from "../../services/drivers/drivers.service";

const router = Router();

// Auth routes
router.post("/auth/signup", validateSignupDriver, signupDriver);
router.post("/auth/login", validateLoginDriver, loginDriver);

router.post("/auth/update/phone", validateAuthChangeMobile, changePhone);

router.post("/auth/verify-email", validateVerifyEmail, verifyEmail);
router.post("/auth/verify-phone", validateVerifyMobile, verifyMobile);

router.post(
  "/auth/verify-email/resend",
  validateRequestOtpForEmailUpdate,
  requestResendOtpForEmail,
);
router.post(
  "/auth/verify-phone/resend",
  validateRequestOtpForMobileUpdate,
  requestResendOtpForMobile,
);

router.post(
  "/auth/request-password-reset",
  validateRequestPasswordReset,
  requestPasswordReset,
);
router.post("/auth/reset-password", validateResetPassword, resetPassword);

router.post(
  "/auth/refresh-token",
  validateRefreshDriverAuthToken,
  verifyRefreshAuthStateByTokenQuery(DriverService),
  refreshDriverAuthToken,
);

import kycRouter from "./drivers.kyc.route";
router.use("/kyc", kycRouter);

// router.use("/", (req, res, next) => {
//   if (req.method === "POST") {
//     const originalSend = res.send;
//     res.send = function (body) {
//       logger.info(
//         req.url,
//         req?.headers?.["authorization"] || "No Authorization",
//         // req.headers,
//         "req",
//         req.body,
//         "response",
//         body,
//       );
//       return originalSend.call(this, body);
//     };
//   }

//   next();
// });

router.use(verifyDriverAuthToken);

router.post("/auth/update/email", validateAuthChangeEmail, changeEmail);

// Onboard (Account setup)
router.post("/onboarding/vehicle", validateOnboardVehicle, onboardVehicle);

router.post("/account/setup-account", validateSetupAccount, setupAccount);
router.post(
  "/account/verify-email",
  validateVerifyUpdateEmail,
  verifyUpdateEmail,
);
router.post(
  "/account/verify-phone",
  validateVerifyUpdatePhone,
  verifyUpdatePhone,
);

router.get("/my-profile", getProfile);
router.put("/update", validateUpdateUser, updateUser);
router.patch("/auth/deactivate", deactivateDriver);

import driverVehicles from "./driver.vehicle.routes";
router.use("/vehicles", driverVehicles);

import deliveryChat from "./rider.chat.route";
router.use("/chat", deliveryChat);

import shareThought from "./rider.thought.route";
router.use("/share", shareThought);

import support from "./rider.support.routes";
router.use("/support", support);

import riderRatings from "./rider.ratings.route";
router.use("/ratings", riderRatings);

import driverBankAccounts from "./driver.bankaccount.routes";
router.use("/bank-accounts", driverBankAccounts);

import driverEarnings from "./driver.earnings.routes";
router.use("/earnings", driverEarnings);

import driverLocation from "./driver.location.route";
router.use("/location", driverLocation);

import driverRoutes from "./driver.deliveries.route";
router.use("/deliveries", driverRoutes);

import driverNotificationsRouter from "./driver.notifications.route";
router.use("/notifications", driverNotificationsRouter);

import driverCallsRouter from "./driver.calls.route";
import logger from "../../utils/logger/logger.util";
router.use("/call", driverCallsRouter);

import driverPromotionsRouter from "./driver.promotions.route";
router.use("/promotions", driverPromotionsRouter);

export default router;
