import mongoose, { Types } from "mongoose";
import Permission from "../../models/Permission.model";
import Role from "../../models/Roles.model";
import {
  managerPermissions,
  supportPermissions,
} from "../../utils/data/permissions";
import logger from "../../utils/logger/logger.util";

class PermissionServiceImpl {
  /**
   * Get all roles for a business.
   * If no roles exist, lazily seed default ones first.
   */
  async getRolesForBusiness(businessId: string) {
    let roles = await Role.find({ entity: businessId, entityType: "Business" })
      .populate("permissions")
      .lean();

    if (!roles || roles.length === 0) {
      logger.info(
        `No roles found for business ${businessId}. Seeding defaults...`,
      );
      await this.upsertDefaultBusinessRoles(businessId);
      roles = await Role.find({ entity: businessId, entityType: "Business" })
        .populate("permissions")
        .lean();
    }

    return roles;
  }

  async getRolePermissions(businessId: string, roleName: string) {
    const role = await Role.findOne({ entity: businessId, name: roleName })
      .populate("permissions")
      .lean();

    if (!role) {
      logger.info(
        `Role '${roleName}' not found for business ${businessId}. Seeding defaults...`,
      );
      await this.upsertDefaultBusinessRoles(businessId);
      return Role.findOne({ entity: businessId, name: roleName })
        .populate("permissions")
        .lean();
    }

    return role;
  }

  async updateRolePermissions(
    businessId: string,
    roleName: string,
    permissionKeys: string[] = [],
  ) {
    const perms = await Permission.find({ key: { $in: permissionKeys } })
      .select("_id")
      .lean();

    const permissionIds = perms.map((p) => p._id as Types.ObjectId);

    const role = await Role.findOneAndUpdate(
      { name: roleName, entity: businessId },
      {
        $set: {
          name: roleName,
          entity: new mongoose.Types.ObjectId(businessId),
          entityType: "Business",
          permissions: permissionIds,
          type: "custom",
          status: "active",
        },
      },
      { new: true, upsert: true, setDefaultsOnInsert: true },
    ).populate("permissions");

    return role;
  }

  async updateRoles(
    businessId: string,
    roles: { name: string; permissionKeys: string[] }[],
  ) {
    if (!Array.isArray(roles) || roles.length === 0) {
      throw new Error("Roles array is required");
    }

    const results = await Promise.all(
      roles.map(async ({ name, permissionKeys }) => {
        const perms = await Permission.find({ key: { $in: permissionKeys } })
          .select("_id")
          .lean();

        const permissionIds = perms.map((p) => p._id as Types.ObjectId);

        const updatedRole = await Role.findOneAndUpdate(
          { name, entity: businessId },
          {
            $set: {
              name,
              entity: new mongoose.Types.ObjectId(businessId),
              entityType: "Business",
              permissions: permissionIds,
              type: "custom",
              status: "active",
            },
          },
          { new: true, upsert: true, setDefaultsOnInsert: true },
        ).populate("permissions");

        return updatedRole;
      }),
    );

    return results;
  }

  /**
   * Seeds default manager/support roles and permissions for a business.
   */
  async upsertDefaultBusinessRoles(businessId: string) {
    // Merge role permission defs and deduplicate by key to avoid race-created duplicates
    const combined = [...managerPermissions, ...supportPermissions];
    const defsByKey = new Map(combined.map((d) => [d.key, d] as const));

    // Ensure permissions exist (one upsert per unique key)
    await Promise.all(
      Array.from(defsByKey.values()).map((def) =>
        Permission.findOneAndUpdate(
          { key: def.key, scope: def.scope },
          {
            $setOnInsert: { key: def.key, scope: def.scope },
            $set: {
              name: def.name,
              module: def.module,
              subModule: def.subModule,
              description: def.description,
              // scope: def.scope,
            },
          },
          { upsert: true, new: true, setDefaultsOnInsert: true },
        ),
      ),
    );

    const managerKeys = managerPermissions.map((p) => p.key);
    const supportKeys = supportPermissions.map((p) => p.key);

    const [managerPerms, supportPerms] = await Promise.all([
      Permission.find({ key: { $in: managerKeys } })
        .select("_id")
        .lean(),
      Permission.find({ key: { $in: supportKeys } })
        .select("_id")
        .lean(),
    ]);

    const managerIds = managerPerms.map((p) => p._id as Types.ObjectId);
    const supportIds = supportPerms.map((p) => p._id as Types.ObjectId);

    const [managerRole, supportRole] = await Promise.all([
      Role.findOneAndUpdate(
        { name: "manager", entity: businessId },
        {
          $set: {
            permissions: managerIds,
            entity: new mongoose.Types.ObjectId(businessId),
            entityType: "Business",
            status: "active",
            type: "custom",
          },
        },
        { new: true, upsert: true, setDefaultsOnInsert: true },
      ).populate("permissions"),

      Role.findOneAndUpdate(
        { name: "support", entity: businessId },
        {
          $set: {
            permissions: supportIds,
            entity: new mongoose.Types.ObjectId(businessId),
            entityType: "Business",
            status: "active",
            type: "custom",
          },
        },
        { new: true, upsert: true, setDefaultsOnInsert: true },
      ).populate("permissions"),
    ]);

    return { managerRole, supportRole };
  }

  async getAllPermissions(scope?: string) {
    const filter: Record<string, any> = {};
    if (scope) filter.scope = scope;

    const permissions = await Permission.find(filter).lean();
    return permissions;
  }

  async getPermissionKeys(scope?: string) {
    const filter: Record<string, any> = {};
    if (scope) filter.scope = scope;

    const permissions = await Permission.find(filter).select("key").lean();
    return permissions.map((p) => p.key);
  }
}

const PermissionService = new PermissionServiceImpl();
export default PermissionService;
