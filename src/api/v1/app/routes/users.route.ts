import { Router } from "express";
import {
  appleLogin,
  deactivateUserAccount,
  getProfile,
  googleLogin,
  linkOauthAccount,
  loginUser,
  refreshUserAuthToken,
  requestOtpForLogin,
  setupAccount,
  updateUser,
  verifyUpdateEmail,
  verifyUpdatePhone,
} from "../controllers/user.controller";
import {
  validateLogin,
  validateRefreshUserAuthToken,
  validateRequestOtp,
  validateSetupAccount,
  validateSignup,
  validateUpdateUser,
  validateVerifyEmail,
  validateVerifyPhone,
} from "../../utils/validators/user.validator";
import {
  verifyAuthToken,
  verifyRefreshAuthStateByTokenQuery,
} from "../middlewares/auth.middleware";
import UserService from "../../services/users/user.service";
import userFavouriteRouter from "./user.favourite.route";
import logger from "../../utils/logger/logger.util";

const router = Router();

// router.post(
//   "/auth/signup/request-code",
//   validateRequestOtp,
//   requestOtpForSignup,
// );
// router.post("/auth/signup", validateSignup, signupUser);

router.post("/auth/login/request-code", validateRequestOtp, requestOtpForLogin);
router.post("/auth/login", validateLogin, loginUser);

router.post("/auth/login/google", googleLogin);
router.post("/auth/login/apple", appleLogin);

router.post(
  "/auth/refresh-token",
  validateRefreshUserAuthToken,
  verifyRefreshAuthStateByTokenQuery(UserService),
  refreshUserAuthToken,
);

// router.use("/cart/checkout/estimate", (req, res, next) => {
//   const originalSend = res.send;
//   res.send = function (body) {
//     logger.info(
//       "Checkout Estimate Response:",
//       req?.headers?.["authorization"] || "No Authorization",
//       body,

//       req.headers,
//     );
//     return originalSend.call(this, body);
//   };
//   next();
// });
router.use(verifyAuthToken);
router.post("/auth/setup-account", validateSetupAccount, setupAccount);
router.post("/auth/verify-email", validateVerifyEmail, verifyUpdateEmail);
router.post("/auth/verify-phone", validateVerifyPhone, verifyUpdatePhone);

router.get("/my-profile", getProfile);
router.post("/update", validateUpdateUser, updateUser);

// Link social account (for logged-in users)
router.post("/auth/link/:provider", linkOauthAccount);

// deactivate user account
router.patch("/auth/deactivate", deactivateUserAccount);

import ordersRouter from "./user.order.route";
import addressRouter from "./user.address.route";
import cartRouter from "./user.cart.routes";
import walletRouter from "./user.wallet.routes";
import cardRouter from "./user.card.routes";
import supportRouter from "./user.support.routes";
import shareThought from "./user.thought.route";
import deliveryChat from "./user.chat.route";
import advertRouter from "./user.advert.route";
import driverRouter from "./user.rider.route";
import userNotificationsRouter from "./user.notifications.route";
import userCallsRouter from "./user.calls.route";
import userPromotionsRouter from "./user.promotions.route";

router.use("/orders", ordersRouter);
router.use("/address", addressRouter);
router.use("/cart", cartRouter);
router.use("/wallet", walletRouter);
router.use("/support", supportRouter);
router.use("/cards", cardRouter);
router.use("/chat", deliveryChat);
router.use("/favourites", userFavouriteRouter);
router.use("/advert", advertRouter);
router.use("/driver", driverRouter);
router.use("/notifications", userNotificationsRouter);
router.use("/share", shareThought);
router.use("/call", userCallsRouter);
router.use("/promotions", userPromotionsRouter);

export default router;
