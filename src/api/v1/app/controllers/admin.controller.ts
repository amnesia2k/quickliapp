import { Request, Response } from "express";
import AdminService from "../../services/admin/admin.service";
import respond from "../../utils/respond";
import AdminDashboardService from "../../services/admin/dashboard/admin.dashboard.service";

export const coldInviteAdmin = async (req: Request, res: Response) => {
  const { fullname, email, role, secret } = req.body;
  const result = await AdminService.coldInviteAdmin({
    fullname,
    email,
    role,
    secret,
  });

  return respond(res, 200, result.message, result.admin);
};

export const inviteAdmin = async (req: Request, res: Response) => {
  const { fullname, email, role } = req.body;
  const result = await AdminService.inviteAdmin({
    fullname,
    email,
    role,
  });

  return respond(res, 200, result.message, result.admin);
};

export const loginAdmin = async (req: Request, res: Response) => {
  const { email, password } = req.body;
  const result = await AdminService.login(email, password);
  return respond(res, 200, result.message, result.admin);
};

export const requestAdminPasswordReset = async (
  req: Request,
  res: Response,
) => {
  const { email } = req.body;
  const result = await AdminService.requestPasswordReset(email);
  return respond(res, 200, result.message);
};

export const resetAdminPassword = async (req: Request, res: Response) => {
  const { email, code, newPassword } = req.body;
  const result = await AdminService.resetPassword({
    email,
    code,
    newPassword,
  });
  return respond(res, 200, result.message);
};

export const refreshAdminAuthToken = async (req: Request, res: Response) => {
  const result = await AdminService.refreshAuthToken(req.user._id);

  return respond(res, 200, "Token refreshed successfully", result);
};

export const getAdminProfile = async (req: Request, res: Response) => {
  const admin = await AdminService.getProfile(req.user._id);
  respond(res, 200, "Admin profile retrieved successfully", admin);
};

export const getAdminById = async (req: Request, res: Response) => {
  const admin = await AdminService.getUserById(req.params.id);
  respond(res, 200, "Admin retrieved successfully", admin);
};

export const setupAdminAccount = async (req: Request, res: Response) => {
  const result = await AdminService.setupAccount(req.user._id, req.body);
  respond(res, 200, "Admin account set up successfully", result.user);
};

export const updateAdmin = async (req: Request, res: Response) => {
  const admin = await AdminService.updateSelf(req.user._id, req.body);
  respond(res, 200, "Admin updated successfully", { admin });
};

export const getAdminSummary = async (req: Request, res: Response) => {
  const overview = await AdminDashboardService.getSummary();

  respond(
    res,
    200,
    "Admin dashboard overview retrieved successfully",
    overview,
  );
};

export const listAdmins = async (req: Request, res: Response) => {
  const { page, limit, search, role, status } = req.query;
  const result = await AdminService.listAllAdmins({
    page: page ? parseInt(page as string) : undefined,
    limit: limit ? parseInt(limit as string) : undefined,
    search: search as string,
    role: role as string,
    status: status as string,
  });
  respond(res, 200, "Admins retrieved successfully", result);
};

export const updateAdminById = async (req: Request, res: Response) => {
  const admin = await AdminService.updateAdmin(req.params.id, req.body);
  respond(res, 200, "Admin updated successfully", { admin });
};

export const deactivateAdmin = async (req: Request, res: Response) => {
  const { id } = req.params;
  const data = await AdminService.deactivateAdmin(id);
  respond(res, 200, "Admin account deactivated successfully", data);
};

export const reactivateAdmin = async (req: Request, res: Response) => {
  const { id } = req.params;
  const data = await AdminService.reactivateAdmin(id);
  respond(res, 200, "Admin account reactivated successfully", data);
};
