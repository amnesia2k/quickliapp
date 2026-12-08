import { Router } from "express";
import {
  deactivateVendor,
  getProfile,
  loginUser,
  refreshVendorAuthToken,
  requestPasswordReset,
  requestResendOtpForEmail,
  requestResendOtpForMobile,
  resetPassword,
  setupAccount,
  updateUser,
  verifyEmail,
  verifyMobile,
  verifyUpdateEmail,
  verifyUpdatePhone,
} from "../controllers/vendor.controller";
import {
  validateLogin,
  validateRefreshVendorAuthToken,
  validateRequestOtpForEmailUpdate,
  validateRequestOtpForMobileUpdate,
  validateRequestPasswordReset,
  validateResetPassword,
  validateSetupAccount,
  validateSignup,
  validateUpdateUser,
  validateVerifyEmail,
  validateVerifyPhone,
} from "../../utils/validators/vendor.validator";
import {
  verifyAuthToken,
  verifyRefreshAuthStateByTokenQuery,
  verifyVendorAuthToken,
} from "../middlewares/auth.middleware";
import { signupUser } from "../controllers/vendor.controller";
import VendorService from "../../services/vendors/vendors.service";

const router = Router();

// router.post(
//   "/auth/signup/request-code",
//   validateRequestOtp,
//   requestOtpForSignup,
// );
router.post("/auth/signup", validateSignup, signupUser);
router.post("/auth/login", validateLogin, loginUser);

router.post("/auth/verify-email", validateVerifyEmail, verifyEmail);
router.post("/auth/verify-phone", validateVerifyPhone, verifyMobile);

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

// router.post("/auth/login/google", googleLogin);
// router.post("/auth/login/apple", appleLogin);

router.post(
  "/auth/refresh-token",
  validateRefreshVendorAuthToken,
  verifyRefreshAuthStateByTokenQuery(VendorService),
  refreshVendorAuthToken,
);

router.use(verifyVendorAuthToken);
router.post("/account/setup-account", validateSetupAccount, setupAccount);
router.post("/account/verify-email", validateVerifyEmail, verifyUpdateEmail);
router.post("/account/verify-phone", validateVerifyPhone, verifyUpdatePhone);

router.get("/my-profile", getProfile);
router.post("/update", validateUpdateUser, updateUser);
router.patch("/deactivate", deactivateVendor);

// Link social account (for logged-in users)
// router.post("/auth/link/:provider", linkOauthAccount);

export default router;
