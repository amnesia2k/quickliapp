import { Request, Response } from "express";
import respond from "@/api/v1/utils/respond";
import AdminPermissionService from "@/api/v1/services/admin/permissions/admin.permissions.service";
import PermissionService from "@/api/v1/services/permission/permission.service";

/**
 * List all admin roles (platform scope).
 */
export const listAdminRoles = async (req: Request, res: Response) => {
  const roles = await AdminPermissionService.getAdminRoles();
  return respond(res, 200, "Admin roles fetched successfully", roles);
};

/**
 * Get a single admin role by name.
 */
export const getAdminRole = async (req: Request, res: Response) => {
  const { roleName } = req.params;
  const role = await AdminPermissionService.getAdminRoleByName(roleName);
  return respond(res, 200, "Admin role fetched successfully", role);
};

/**
 * Update a single admin role’s permissions.
 * Mirrors business `updateRole` but for platform admins.
 */
export const updateAdminRole = async (req: Request, res: Response) => {
  const { roleName } = req.params;
  const { permissionKeys } = req.body as { permissionKeys: string[] };

  const role = await AdminPermissionService.upsertAdminRole(
    roleName,
    permissionKeys || [],
  );

  return respond(res, 200, "Admin role permissions updated successfully", role);
};

/**
 * Bulk update multiple admin roles in one request.
 * Mirrors business `updateRoles` but for platform admins.
 */
export const updateAdminRoles = async (req: Request, res: Response) => {
  const { roles } = req.body as {
    roles: { name: string; permissionKeys: string[] }[];
  };

  const data = await AdminPermissionService.updateAdminRoles(roles || []);
  return respond(res, 200, "Admin roles updated successfully", data);
};

/**
 * Fetch all permissions scoped to admin.
 */
export const getAllAdminPermissions = async (req: Request, res: Response) => {
  const perms = await PermissionService.getAllPermissions("admin");
  return respond(res, 200, "Admin permissions fetched successfully", perms);
};

/**
 * Fetch only permission keys scoped to admin.
 */
export const getAdminPermissionKeys = async (req: Request, res: Response) => {
  const perms = await PermissionService.getPermissionKeys("admin");
  return respond(res, 200, "Admin permission keys fetched successfully", perms);
};

/**
 * Create a new admin role.
 */
export const createAdminRole = async (req: Request, res: Response) => {
  const { name, permissionKeys } = req.body as {
    name: string;
    permissionKeys: string[];
  };

  const role = await AdminPermissionService.createAdminRole(
    name,
    permissionKeys || [],
  );

  return respond(res, 201, "Admin role created successfully", role);
};

/**
 * Create a new admin permission.
 */
export const createAdminPermission = async (req: Request, res: Response) => {
  const { key, name, module, description } = req.body as {
    key: string;
    name: string;
    module: string;
    description?: string;
  };

  const permission = await AdminPermissionService.createAdminPermission(
    key,
    name,
    module,
    description,
  );

  return respond(res, 201, "Admin permission created successfully", permission);
};
