import { NextFunction, Request, Response } from "express";
import respond from "@/api/v1/utils/respond";
import AdminPermissionService from "@/api/v1/services/admin/permissions/admin.permissions.service";
import type { PermissionKey } from "@/api/v1/utils/permissions";
import _ from "lodash";

/**
 * RBAC permission checker for Admin accounts (Quickli platform).
 * Uses lazy role seeding from PermissionService for admin-scoped roles.
 */
export const authorizeAdmin = (required: PermissionKey[]) => {
  return async (req: Request, res: Response, next: NextFunction) => {
    try {
      const admin = req.user as any;
      if (!admin)
        return respond(res, 401, "Please authenticate to access this resource");

      // Backwards-compat: legacy admins with role "admin" behave like "super-admin"
      const effectiveRoleName =
        admin.role === "admin" ? "super-admin" : admin.role;

      const roles = await AdminPermissionService.getAdminRoles();
      const role = roles.find((r: any) => r.name === effectiveRoleName);
      if (!role) return respond(res, 403, "Forbidden: Role not found");

      const perms: string[] = _.flattenDeep(
        (role.permissions || []).map((p: any) => p.key),
      );
      if (!required.some((k) => perms.includes(k)))
        return respond(
          res,
          403,
          "You do not have access to perform this action",
        );

      next();
    } catch (e: any) {
      return respond(res, 500, e.message || "Authorization failed");
    }
  };
};

export default authorizeAdmin;
