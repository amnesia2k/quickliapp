import { Request, Response } from "express";
import StaffService from "../../services/staff/staff.service";
import respond from "../../utils/respond";

export const inviteStaff = async (req: Request, res: Response) => {
  const { message, staff, tempPassword } = await StaffService.inviteStaff({
    ...req.body,
    businessId: req.params.businessId,
    invitedBy: req.user._id,
  });
  respond(res, 201, message, { staff, tempPassword });
};

export const deactivateStaff = async (req: Request, res: Response) => {
  const staff = await StaffService.deactivateStaff(req.params.staffId);
  respond(res, 200, "Staff deactivated successfully", staff);
};

export const getStaffList = async (req: Request, res: Response) => {
  const staffList = await StaffService.getStaffList(
    req.params.businessId as string,
    {
      search:
        typeof req.query.search === "string" ? req.query.search : undefined,
    },
  );
  respond(res, 200, "Staff list retrieved successfully", staffList);
};

export const getStaffById = async (req: Request, res: Response) => {
  const staff = await StaffService.getStaffById(req.params.staffId);
  respond(res, 200, "Staff retrieved successfully", staff);
};

export const updateStaff = async (req: Request, res: Response) => {
  const staff = await StaffService.updateStaff(req.params.staffId, req.body);
  respond(res, 200, "Staff updated successfully", staff);
};

export const removeStaff = async (req: Request, res: Response) => {
  const result = await StaffService.removeStaff(req.params.staffId);
  respond(res, 200, result.message);
};
