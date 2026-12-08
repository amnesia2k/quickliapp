import { NextFunction, Request, Response } from "express";
import respond from "@/api/v1/utils/respond";
import PermissionService from "@/api/v1/services/permission/permission.service";
import type { PermissionKey } from "@/api/v1/utils/permissions";
import _ from "lodash";

/**
 * RBAC permission checker for Staff accounts.
 * Uses lazy role seeding from PermissionService automatically.
 */
export const authorize = (required: PermissionKey[]) => {
  return async (req: Request, res: Response, next: NextFunction) => {
    try {
      const staff = req.user as any;
      if (!staff)
        return respond(res, 401, "Please authenticate to access this resource");

      const roles = await PermissionService.getRolesForBusiness(
        staff.businessId,
      );
      const role = roles.find((r: any) => r.name === staff.role);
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

export default authorize;
