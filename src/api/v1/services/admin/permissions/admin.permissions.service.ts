import { Types } from "mongoose";
import Permission from "@/api/v1/models/Permission.model";
import Role, { RoleType } from "@/api/v1/models/Roles.model";
import {
  adminSuperAdminPermissions,
  adminSupportManagerPermissions,
  adminProductManagerPermissions,
  adminFinanceManagerPermissions,
  adminOperationsManagerPermissions,
} from "@/api/v1/utils/data/permissions";
import logger from "@/api/v1/utils/logger/logger.util";

class AdminPermissionServiceImpl {
  /**
   * Get all platform admin roles.
   * Lazily seeds default admin roles if none exist.
   */
  async getAdminRoles() {
    let roles = await Role.find({
      entityType: "Admin",
    })
      .populate("permissions")
      .lean();

    if (!roles || roles.length === 0) {
      logger.info(`No admin roles found. Seeding default admin roles...`);
      await this.upsertDefaultAdminRoles();
      roles = await Role.find({
        entityType: "Admin",
      })
        .populate("permissions")
        .lean();
    }

    return roles;
  }

  /**
   * Get a specific admin role (platform scope).
   * Lazily seeds defaults if not found.
   */
  async getAdminRoleByName(roleName: string) {
    const role = await Role.findOne({
      name: roleName,
      entityType: "Admin",
    })
      .populate("permissions")
      .lean();

    if (!role) {
      logger.info(
        `Admin role '${roleName}' not found. Seeding default admin roles...`,
      );
      await this.upsertDefaultAdminRoles();
      return Role.findOne({
        name: roleName,
        entityType: "Admin",
      })
        .populate("permissions")
        .lean();
    }

    return role;
  }

  /**
   * Create or update a platform admin role with explicit permission keys.
   */
  async upsertAdminRole(name: string, permissionKeys: string[] = []) {
    const perms = await Permission.find({
      key: { $in: permissionKeys },
      scope: "admin",
    })
      .select("_id")
      .lean();

    const permissionIds = perms.map((p) => p._id as Types.ObjectId);

    const role = await Role.findOneAndUpdate(
      { name, entityType: "Admin" },
      {
        $set: {
          name,
          entity: undefined,
          entityType: "Admin",
          permissions: permissionIds,
          type: RoleType.admin,
          status: "active",
        },
      },
      { new: true, upsert: true, setDefaultsOnInsert: true },
    ).populate("permissions");

    return role;
  }

  /**
   * Bulk update platform admin roles (no businessId, entityType: "Admin").
   * Mirrors business `updateRoles` but for admin-scoped roles.
   */
  async updateAdminRoles(roles: { name: string; permissionKeys: string[] }[]) {
    if (!Array.isArray(roles) || roles.length === 0) {
      throw new Error("Roles array is required");
    }

    const results = await Promise.all(
      roles.map(async ({ name, permissionKeys }) => {
        const perms = await Permission.find({
          key: { $in: permissionKeys },
          scope: "admin",
        })
          .select("_id")
          .lean();

        const permissionIds = perms.map((p) => p._id as Types.ObjectId);

        const updatedRole = await Role.findOneAndUpdate(
          { name, entityType: "Admin" },
          {
            $set: {
              name,
              entity: undefined,
              entityType: "Admin",
              permissions: permissionIds,
              type: RoleType.admin,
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
   * Seed default platform admin roles & permissions.
   * - super-admin
   * - support:manager
   * - product:manager
   * - finance:manager
   * - operations:manager
   */
  async upsertDefaultAdminRoles() {
    const allAdminDefs = [
      ...adminSuperAdminPermissions,
      ...adminSupportManagerPermissions,
      ...adminProductManagerPermissions,
      ...adminFinanceManagerPermissions,
      ...adminOperationsManagerPermissions,
    ];

    // Deduplicate by key
    const defsByKey = new Map(allAdminDefs.map((d) => [d.key, d] as const));

    // Ensure permissions exist with scope "admin"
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

    const superKeys = adminSuperAdminPermissions.map((p) => p.key);
    const supportManagerKeys = adminSupportManagerPermissions.map((p) => p.key);
    const productManagerKeys = adminProductManagerPermissions.map((p) => p.key);
    const financeManagerKeys = adminFinanceManagerPermissions.map((p) => p.key);
    const operationsManagerKeys = adminOperationsManagerPermissions.map(
      (p) => p.key,
    );

    const [
      superPerms,
      supportManagerPerms,
      productManagerPerms,
      financeManagerPerms,
      operationsManagerPerms,
    ] = await Promise.all([
      Permission.find({ key: { $in: superKeys }, scope: "admin" })
        .select("_id")
        .lean(),
      Permission.find({ key: { $in: supportManagerKeys }, scope: "admin" })
        .select("_id")
        .lean(),
      Permission.find({ key: { $in: productManagerKeys }, scope: "admin" })
        .select("_id")
        .lean(),
      Permission.find({ key: { $in: financeManagerKeys }, scope: "admin" })
        .select("_id")
        .lean(),
      Permission.find({ key: { $in: operationsManagerKeys }, scope: "admin" })
        .select("_id")
        .lean(),
    ]);

    const superIds = superPerms.map((p) => p._id as Types.ObjectId);
    const supportManagerIds = supportManagerPerms.map(
      (p) => p._id as Types.ObjectId,
    );
    const productManagerIds = productManagerPerms.map(
      (p) => p._id as Types.ObjectId,
    );
    const financeManagerIds = financeManagerPerms.map(
      (p) => p._id as Types.ObjectId,
    );
    const operationsManagerIds = operationsManagerPerms.map(
      (p) => p._id as Types.ObjectId,
    );

    await Promise.all([
      Role.findOneAndUpdate(
        { name: "super-admin", entityType: "Admin" },
        {
          $set: {
            permissions: superIds,
            entity: undefined,
            entityType: "Admin",
            status: "active",
            type: RoleType.admin,
          },
        },
        { new: true, upsert: true, setDefaultsOnInsert: true },
      ).populate("permissions"),

      Role.findOneAndUpdate(
        { name: "admin", entityType: "Admin" },
        {
          $set: {
            permissions: superIds,
            entity: undefined,
            entityType: "Admin",
            status: "active",
            type: RoleType.admin,
          },
        },
        { new: true, upsert: true, setDefaultsOnInsert: true },
      ).populate("permissions"),

      Role.findOneAndUpdate(
        { name: "support:manager", entityType: "Admin" },
        {
          $set: {
            permissions: supportManagerIds,
            entity: undefined,
            entityType: "Admin",
            status: "active",
            type: RoleType.admin,
          },
        },
        { new: true, upsert: true, setDefaultsOnInsert: true },
      ).populate("permissions"),
      Role.findOneAndUpdate(
        { name: "product:manager", entityType: "Admin" },
        {
          $set: {
            permissions: productManagerIds,
            entity: undefined,
            entityType: "Admin",
            status: "active",
            type: RoleType.admin,
          },
        },
        { new: true, upsert: true, setDefaultsOnInsert: true },
      ).populate("permissions"),
      Role.findOneAndUpdate(
        { name: "finance:manager", entityType: "Admin" },
        {
          $set: {
            permissions: financeManagerIds,
            entity: undefined,
            entityType: "Admin",
            status: "active",
            type: RoleType.admin,
          },
        },
        { new: true, upsert: true, setDefaultsOnInsert: true },
      ).populate("permissions"),
      Role.findOneAndUpdate(
        { name: "operations:manager", entityType: "Admin" },
        {
          $set: {
            permissions: operationsManagerIds,
            entity: undefined,
            entityType: "Admin",
            status: "active",
            type: RoleType.admin,
          },
        },
        { new: true, upsert: true, setDefaultsOnInsert: true },
      ).populate("permissions"),
    ]);
  }

  /**
   * Create a new platform admin role.
   */
  async createAdminRole(name: string, permissionKeys: string[] = []) {
    const existingRole = await Role.findOne({ name, entityType: "Admin" });
    if (existingRole) {
      throw new Error(`Admin role '${name}' already exists`);
    }

    const perms = await Permission.find({
      key: { $in: permissionKeys },
      scope: "admin",
    })
      .select("_id")
      .lean();

    const permissionIds = perms.map((p) => p._id as Types.ObjectId);

    const role = await Role.create({
      name,
      entity: undefined,
      entityType: "Admin",
      permissions: permissionIds,
      type: RoleType.admin,
      status: "active",
    });

    return role.populate("permissions");
  }

  /**
   * Create a new "admin" scoped permission.
   */
  async createAdminPermission(
    key: string,
    name: string,
    module: string,
    description?: string,
  ) {
    const existingPermission = await Permission.findOne({
      key,
      scope: "admin",
    });
    if (existingPermission) {
      throw new Error(`Admin permission '${key}' already exists`);
    }

    const permission = await Permission.create({
      key,
      name,
      module,
      description,
      scope: "admin",
    });

    return permission;
  }
}

const AdminPermissionService = new AdminPermissionServiceImpl();
export default AdminPermissionService;
