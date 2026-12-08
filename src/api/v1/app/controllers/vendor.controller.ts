import { Request, Response } from "express";
import UserService from "../../services/users/user.service";
import respond from "../../utils/respond";
import VendorService from "../../services/vendors/vendors.service";
import { getUserIpAddress } from "../../utils";

export const signupUser = async (req, res) => {
  const { message, user } = await VendorService.signup(req.body);
  respond(res, 201, message, user);
};

export const verifyMobile = async (req: Request, res: Response) => {
  const { phone, code } = req.body;

  const { message, user } = await VendorService.verifyMobile(phone, code);
  respond(res, 200, message, user);
};

export const verifyEmail = async (req: Request, res: Response) => {
  const { email, code } = req.body;

  const { message, user } = await VendorService.verifyEmail(email, code);
  respond(res, 200, message, user);
};

export const requestResendOtpForMobile = async (
  req: Request,
  res: Response,
) => {
  const { phone } = req.body;
  const { message } = await VendorService.requestResendOtpForMobile({ phone });
  respond(res, 200, message);
};

export const requestResendOtpForEmail = async (req: Request, res: Response) => {
  const { email } = req.body;
  const { message } = await VendorService.requestResendOtpForEmail({ email });
  respond(res, 200, message);
};

export const loginUser = async (req, res) => {
  const { message, user } = await VendorService.login({
    ...req.body,
    ip: getUserIpAddress(req),
    userAgent: req.headers["user-agent"] as string,
  });
  respond(res, 200, message, user);
};

// export const googleLogin = async (req, res) => {
//   const { idToken } = req.body;

//   // if (!idToken) {
//   //   return res.status(400).json({ error: "ID token is required" });
//   // }

//   const { message, user } = await UserService.googleLogin(idToken);
//   respond(res, 200, message, user);
// };

// export const appleLogin = async (req, res) => {
//   const { identityToken } = req.body;

//   // if (!identityToken) {
//   //   return res.status(400).json({ error: 'Identity token is required' });
//   // }

//   const { message, user } = await UserService.appleLogin(identityToken);
//   respond(res, 200, message, user);
// };

export const getProfile = async (req: Request, res) => {
  const user = await VendorService.getProfile(req.user._id);
  respond(res, 200, "User profile retrieved successfully", user);
};

export const updateUser = async (req: Request, res) => {
  const user = await VendorService.updateUser(req.user._id, req.body);
  respond(res, 200, "SUCCESS", user);
};

export const setupAccount = async (req: Request, res) => {
  const { message, user } = await VendorService.setupAccount(
    req.user._id,
    req.body,
  );
  respond(res, 200, message, user);
};

export const verifyUpdateEmail = async (req: Request, res) => {
  const { message, user } = await UserService.verifyUpdateEmail(
    req.user._id,
    req.body,
  );
  respond(res, 200, message, user);
};

export const verifyUpdatePhone = async (req: Request, res) => {
  const { message, user } = await UserService.verifyUpdatePhone(
    req.user._id,
    req.body,
  );
  respond(res, 200, message, user);
};

export const refreshVendorAuthToken = async (req: Request, res: Response) => {
  const staff = await VendorService.refreshAuthToken(req.user._id);
  respond(res, 200, "Token refreshed successfully", staff);
};

export const requestPasswordReset = async (req: Request, res: Response) => {
  const { message } = await VendorService.requestPasswordReset(req.body);
  respond(res, 200, message);
};

export const resetPassword = async (req: Request, res: Response) => {
  const { message } = await VendorService.resetPassword(req.body);
  respond(res, 200, message);
};

export const deactivateVendor = async (req: Request, res: Response) => {
  const vendor = await VendorService.deactivateVendor(req.user._id);
  respond(res, 200, "Vendor deactivated Successfully", vendor);
};

// export const linkOauthAccount = async (req: Request, res) => {
//   const { provider } = req.params;
//   const { token } = req.body;
//   const userId = req.user?._id;

//   // if (!["google", "apple"].includes(provider)) {
//   //   return res.status(400).json({ error: "Invalid provider" });
//   // }

//   const { message, user } = await UserService.linkSocialAccount(
//     userId,
//     provider as "google" | "apple",
//     token,
//   );
//   respond(res, 200, message, user);
// };
