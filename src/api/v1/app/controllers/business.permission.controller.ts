import { Request, Response } from "express";
import respond from "../../utils/respond";
import PermissionService from "../../services/permission/permission.service";

/**
 * Lazy-seeded Roles controller.
 */
export const getRoles = async (req: Request, res: Response) => {
  const { businessId } = req.params;
  const data = await PermissionService.getRolesForBusiness(businessId);
  return respond(res, 200, "Roles fetched successfully", data);
};

export const getRole = async (req: Request, res: Response) => {
  const { businessId, roleName } = req.params;
  const data = await PermissionService.getRolePermissions(businessId, roleName);
  return respond(res, 200, "Role fetched successfully", data);
};

export const updateRole = async (req: Request, res: Response) => {
  const { businessId, roleName } = req.params;
  const { permissionKeys } = req.body as { permissionKeys: string[] };
  const data = await PermissionService.updateRolePermissions(
    businessId,
    roleName,
    permissionKeys || [],
  );
  return respond(res, 200, "Role permissions updated successfully", data);
};

export const updateRoles = async (req: Request, res: Response) => {
  const { businessId } = req.params;
  const { roles } = req.body as {
    roles: { name: string; permissionKeys: string[] }[];
  };

  const data = await PermissionService.updateRoles(businessId, roles);
  return respond(res, 200, "Roles updated successfully", data);
};

export const getAllPermissions = async (req: Request, res: Response) => {
  const { scope } = req.query as { scope?: string };
  const data = await PermissionService.getAllPermissions(scope);
  return respond(res, 200, "Permissions fetched successfully", data);
};
