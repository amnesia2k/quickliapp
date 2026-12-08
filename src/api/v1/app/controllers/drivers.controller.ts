import { Request, Response } from "express";
import respond from "../../utils/respond";
import DriverService from "../../services/drivers/drivers.service";
import { getUserIpAddress } from "../../utils";

export const signupDriver = async (req: Request, res: Response) => {
  const { message, user } = await DriverService.signup(req.body);
  respond(res, 201, message, user);
};

export const verifyMobile = async (req: Request, res: Response) => {
  const { phone, code } = req.body;
  const { message, user } = await DriverService.verifyMobile(phone, code);
  respond(res, 200, message, user);
};

export const verifyEmail = async (req: Request, res: Response) => {
  const { email, code } = req.body;
  const { message, user } = await DriverService.verifyEmail(email, code);
  respond(res, 200, message, user);
};

export const requestResendOtpForMobile = async (
  req: Request,
  res: Response,
) => {
  const { phone } = req.body;
  const { message } = await DriverService.requestResendOtpForMobile({ phone });
  respond(res, 200, message);
};

export const requestResendOtpForEmail = async (req: Request, res: Response) => {
  const { email } = req.body;
  const { message } = await DriverService.requestResendOtpForEmail({ email });
  respond(res, 200, message);
};

export const loginDriver = async (req: Request, res: Response) => {
  const { message, user } = await DriverService.login({
    ...req.body,
    ip: getUserIpAddress(req),
    userAgent: req.headers["user-agent"] as string,
  });
  respond(res, 200, message, user);
};

export const getProfile = async (req: Request, res: Response) => {
  const user = await DriverService.getProfile(req.user._id);
  respond(res, 200, "User profile retrieved successfully", user);
};

export const updateUser = async (req: Request, res: Response) => {
  const user = await DriverService.updateUser(req.user._id, req.body);
  respond(res, 200, "SUCCESS", user);
};

export const setupAccount = async (req: Request, res: Response) => {
  const { message, user } = await DriverService.setupAccount(
    req.user._id,
    req.body,
  );
  respond(res, 200, message, user);
};

export const changeEmail = async (req: Request, res: Response) => {
  const { email } = req.body;
  const { message, user } = await DriverService.changeEmailOrPhone(
    req.user._id,
    {
      email,
    },
  );
  respond(res, 200, message, user);
};

export const changePhone = async (req: Request, res: Response) => {
  const { phone, id } = req.body;
  const { message, user } = await DriverService.changeEmailOrPhone(id, {
    phone,
  });
  respond(res, 200, message, user);
};

export const verifyUpdateEmail = async (req: Request, res: Response) => {
  const { message, user } = await DriverService.verifyUpdateEmail(
    req.user._id,
    req.body,
  );
  respond(res, 200, message, user);
};

export const verifyUpdatePhone = async (req: Request, res: Response) => {
  const { message, user } = await DriverService.verifyUpdatePhone(
    req.user._id,
    req.body,
  );
  respond(res, 200, message, user);
};

export const refreshDriverAuthToken = async (req: Request, res: Response) => {
  const driver = await DriverService.refreshAuthToken(req.user._id);
  respond(res, 200, "Token refreshed successfully", driver);
};

export const requestPasswordReset = async (req: Request, res: Response) => {
  const { message } = await DriverService.requestPasswordReset(req.body);
  respond(res, 200, message);
};

export const resetPassword = async (req: Request, res: Response) => {
  const { message } = await DriverService.resetPassword(req.body);
  respond(res, 200, message);
};

export const deactivateDriver = async (req: Request, res: Response) => {
  const driver = await DriverService.deactivate(req.user._id);
  respond(res, 200, "Driver deactivated successfully", driver);
};

export const onboardVehicle = async (req: Request, res: Response) => {
  const { message, vehicle } = await DriverService.onboardVehicle(
    req.user._id,
    req.body,
  );
  respond(res, 200, message, vehicle);
};

export const exportDrivers = async (req: Request, res: Response) => {
  const { csv, filename } = await DriverService.exportDriversAsCSV();
  res.setHeader("Content-Type", "text/csv");
  res.setHeader("Content-Disposition", `attachment; filename="${filename}"`);
  res.status(200).send(csv);
};
