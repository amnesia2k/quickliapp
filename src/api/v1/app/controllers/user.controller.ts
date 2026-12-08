import { Request, Response } from "express";
import UserService from "../../services/users/user.service";
import respond from "../../utils/respond";
import { getUserIpAddress } from "../../utils";

// export const signupUser = async (req, res) => {
//   const { message, user } = await UserService.signup(req.body);
//   respond(res, 201, message, user);
// };

// export const verifyMobile = async (req: Request, res: Response) => {
//   const { phone, code } = req.body;

//   const { message, user } = await UserService.verifyMobile(phone, code);
//   respond(res, 201, message, user);
// };

// export const requestOtpForSignup = async (req: Request, res: Response) => {
//   const { phone } = req.body;
//   const { message } = await UserService.requestOtpForSignup({ phone });
//   respond(res, 201, message);
// };

export const requestOtpForLogin = async (req: Request, res: Response) => {
  const data = req.body;
  const { message } = await UserService.requestOtpForLogin(data);
  respond(res, 200, message);
};

export const loginUser = async (req, res) => {
  const { message, user } = await UserService.login({
    ...req.body,
    ip: getUserIpAddress(req),
    userAgent: req.headers["user-agent"] as string,
  });
  respond(res, 200, message, user);
};

export const googleLogin = async (req, res) => {
  const { idToken } = req.body;

  // if (!idToken) {
  //   return res.status(400).json({ error: "ID token is required" });
  // }

  const { message, user } = await UserService.googleLogin(idToken);
  respond(res, 200, message, user);
};

export const appleLogin = async (req, res) => {
  const { identityToken } = req.body;

  // if (!identityToken) {
  //   return res.status(400).json({ error: 'Identity token is required' });
  // }

  const { message, user } = await UserService.appleLogin(identityToken);
  respond(res, 200, message, user);
};

export const getProfile = async (req: Request, res) => {
  const user = await UserService.getProfile(req.user._id);
  respond(res, 200, "User profile retrieved successfully", user);
};

export const updateUser = async (req: Request, res) => {
  const user = await UserService.updateUser(req.user._id, req.body);
  respond(res, 200, "SUCCESS", user);
};

export const setupAccount = async (req: Request, res) => {
  const { message, user } = await UserService.setupAccount(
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

export const linkOauthAccount = async (req: Request, res) => {
  const { provider } = req.params;
  const { token } = req.body;
  const userId = req.user?._id;

  // if (!["google", "apple"].includes(provider)) {
  //   return res.status(400).json({ error: "Invalid provider" });
  // }

  const { message, user } = await UserService.linkSocialAccount(
    userId,
    provider as "google" | "apple",
    token,
  );
  respond(res, 200, message, user);
};

export const refreshUserAuthToken = async (req: Request, res: Response) => {
  const user = await UserService.refreshAuthToken(req.user._id);
  respond(res, 200, "Token refreshed successfully", user);
};

export const deactivateUserAccount = async (req: Request, res: Response) => {
  const user = await UserService.deactivateAccount(req.user._id);
  respond(res, 200, "Account deactivated successfully", user);
};

export const exportUsers = async (req: Request, res: Response) => {
  const { csv, filename } = await UserService.exportUsersAsCSV();
  res.setHeader("Content-Type", "text/csv");
  res.setHeader("Content-Disposition", `attachment; filename="${filename}"`);
  res.status(200).send(csv);
};
