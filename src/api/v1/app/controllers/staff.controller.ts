import { Request, Response } from "express";
import StaffService from "../../services/staff/staff.service";
import respond from "../../utils/respond";
import { Roles } from "../../constants/roles.constant";

export const loginStaff = async (req: Request, res: Response) => {
  const { message, staff } = await StaffService.login(req.body);
  respond(res, 200, message, staff);
};

export const requestStaffPasswordReset = async (
  req: Request,
  res: Response,
) => {
  const { message } = await StaffService.requestPasswordReset(req.body);
  respond(res, 200, message);
};

export const resetStaffPassword = async (req: Request, res: Response) => {
  const { message } = await StaffService.resetPassword(req.body);
  respond(res, 200, message);
};

export const getStaffList = async (req: Request, res: Response) => {
  const staffList = await StaffService.getStaffList(
    req.query.businessId as string,
    {
      search:
        typeof req.query.search === "string" ? req.query.search : undefined,
    },
  );
  respond(res, 200, "Staff list retrieved successfully", staffList);
};

export const getStaffById = async (req: Request, res: Response) => {
  const staff = await StaffService.getStaffById(req.user._id);
  respond(res, 200, "Staff retrieved successfully", staff);
};

export const updateStaff = async (req: Request, res: Response) => {
  const staff = await StaffService.updateStaffRestricted(
    req.user._id,
    req.body,
  );
  respond(res, 200, "Staff updated successfully", staff);
};

export const refreshStaffAuthToken = async (req: Request, res: Response) => {
  const staff = await StaffService.refreshAuthToken(req.user._id);
  respond(res, 200, "Token refreshed successfully", staff);
};

export const updateStaffNotificationPreferences = async (
  req: Request,
  res: Response,
) => {
  const staff = await StaffService.updateNotificationPreferences(
    req.user._id,
    req.body.notificationPreferences,
  );
  respond(res, 200, "Notification preferences updated successfully.", staff);
};
