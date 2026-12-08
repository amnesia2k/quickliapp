export type PermissionScope = "business" | "outlet" | "admin" | "staff";
import { PERMISSIONS } from "../permissions";

export interface DefaultPermissionDef {
  key: string; // e.g., "view:orders"
  name: string; // e.g., "View Orders"
  module: string; // e.g., "Orders"
  subModule?: string;
  description?: string;
  scope: PermissionScope; // e.g., "business"
}

// Manager: view + manage (CRUD) across modules
export const managerPermissions: DefaultPermissionDef[] = [
  // Orders
  {
    key: PERMISSIONS.view.orders,
    name: "View Orders",
    module: "Orders",
    description: "Can view all customer orders",
    scope: "business",
  },
  {
    key: PERMISSIONS.manage.orders,
    name: "Manage Orders",
    module: "Orders",
    description: "Can create, update and cancel orders",
    scope: "business",
  },

  // Products
  {
    key: PERMISSIONS.view.products,
    name: "View Products",
    module: "Products",
    description: "Can view products",
    scope: "business",
  },
  {
    key: PERMISSIONS.manage.products,
    name: "Manage Products",
    module: "Products",
    description: "Can add, update, or remove products",
    scope: "business",
  },

  // Earnings
  {
    key: PERMISSIONS.view.earnings,
    name: "View Earnings",
    module: "Earnings",
    description: "Can view sales and earnings reports",
    scope: "business",
  },
  {
    key: PERMISSIONS.manage.earnings,
    name: "Manage Earnings",
    module: "Earnings",
    description: "Can manage earnings (exports, adjustments)",
    scope: "business",
  },

  // Staff
  {
    key: PERMISSIONS.view.staff,
    name: "View Staff",
    module: "Staff",
    description: "Can view staff members",
    scope: "business",
  },
  {
    key: PERMISSIONS.manage.staff,
    name: "Manage Staff",
    module: "Staff",
    description: "Can add, remove, and manage staff members",
    scope: "business",
  },

  // Support
  {
    key: PERMISSIONS.view.support,
    name: "View Support",
    module: "Support",
    description: "Can view support tickets",
    scope: "business",
  },
  {
    key: PERMISSIONS.manage.support,
    name: "Manage Support",
    module: "Support",
    description: "Can respond to and manage support tickets",
    scope: "business",
  },
];

// Support: Limited view and support handling permissions
export const supportPermissions: DefaultPermissionDef[] = [
  // View-only across modules
  {
    key: PERMISSIONS.view.orders,
    name: "View Orders",
    module: "Orders",
    description: "Can view all customer orders",
    scope: "business",
  },
  {
    key: PERMISSIONS.view.products,
    name: "View Products",
    module: "Products",
    description: "Can view products",
    scope: "business",
  },
  {
    key: PERMISSIONS.view.earnings,
    name: "View Earnings",
    module: "Earnings",
    description: "Can view sales and earnings reports",
    scope: "business",
  },
  {
    key: PERMISSIONS.view.staff,
    name: "View Staff",
    module: "Staff",
    description: "Can view staff members",
    scope: "business",
  },
  {
    key: PERMISSIONS.view.support,
    name: "View Support",
    module: "Support",
    description: "Can view support tickets",
    scope: "business",
  },
];

/**
 * ============================
 * Admin-scoped default roles
 * Scope: "admin" (Quickli app)
 * ============================
 */

// Common view permissions used by all admin roles
const adminViewAllPermissions: DefaultPermissionDef[] = [
  {
    key: PERMISSIONS.view.orders,
    name: "View Orders",
    module: "Orders",
    description: "Can view all customer orders",
    scope: "admin",
  },
  {
    key: PERMISSIONS.view.products,
    name: "View Products",
    module: "Products",
    description: "Can view products",
    scope: "admin",
  },
  {
    key: PERMISSIONS.view.earnings,
    name: "View Earnings",
    module: "Earnings",
    description: "Can view sales and earnings reports",
    scope: "admin",
  },
  {
    key: PERMISSIONS.view.staff,
    name: "View Staff",
    module: "Staff",
    description: "Can view staff and business entities",
    scope: "admin",
  },
  {
    key: PERMISSIONS.view.customers,
    name: "View Customers",
    module: "Customers",
    description: "Can view customers, businesses, and drivers",
    scope: "admin",
  },
  {
    key: PERMISSIONS.view.support,
    name: "View Support",
    module: "Support",
    description: "Can view support tickets",
    scope: "admin",
  },
];

/**
 * super_admin:
 * - Full view + manage for all modules
 */
export const adminSuperAdminPermissions: DefaultPermissionDef[] = [
  ...adminViewAllPermissions,
  {
    key: PERMISSIONS.manage.orders,
    name: "Manage Orders",
    module: "Orders",
    description: "Can create, update and cancel orders",
    scope: "admin",
  },
  {
    key: PERMISSIONS.manage.products,
    name: "Manage Products",
    module: "Products",
    description: "Can add, update, or remove products",
    scope: "admin",
  },
  {
    key: PERMISSIONS.manage.earnings,
    name: "Manage Earnings",
    module: "Earnings",
    description: "Can manage financial operations and earnings",
    scope: "admin",
  },
  {
    key: PERMISSIONS.manage.customers,
    name: "Manage Customers",
    module: "Customers",
    description:
      "Can manage customers, businesses, and drivers-related operations",
    scope: "admin",
  },
  {
    key: PERMISSIONS.manage.staff,
    name: "Manage Staff",
    module: "Staff",
    description: "Can manage other admin users",
    scope: "admin",
  },
  {
    key: PERMISSIONS.manage.support,
    name: "Manage Support",
    module: "Support",
    description: "Can respond to and manage support tickets",
    scope: "admin",
  },
  {
    key: PERMISSIONS.manage.permissions,
    name: "Manage Permissions",
    module: "Permissions",
    description: "Can view and manage admin roles and permissions",
    scope: "admin",
  },
];

/**
 * support_manager:
 * - View all modules
 * - Manage support only
 */
export const adminSupportManagerPermissions: DefaultPermissionDef[] = [
  ...adminViewAllPermissions,
  {
    key: PERMISSIONS.manage.support,
    name: "Manage Support",
    module: "Support",
    description: "Can respond to and manage support tickets",
    scope: "admin",
  },
];

/**
 * product_manager:
 * - View all modules
 * - Manage products only
 */
export const adminProductManagerPermissions: DefaultPermissionDef[] = [
  ...adminViewAllPermissions,
  {
    key: PERMISSIONS.manage.products,
    name: "Manage Products",
    module: "Products",
    description: "Can add, update, or remove products",
    scope: "admin",
  },
];

/**
 * finance_manager:
 * - View all modules
 * - Manage finance/earnings only
 */
export const adminFinanceManagerPermissions: DefaultPermissionDef[] = [
  ...adminViewAllPermissions,
  {
    key: PERMISSIONS.manage.earnings,
    name: "Manage Earnings",
    module: "Earnings",
    description: "Can manage financial operations and earnings",
    scope: "admin",
  },
];

/**
 * operations_manager:
 * - View all modules
 * - Manage support, orders, and customer/business/driver operations
 */
export const adminOperationsManagerPermissions: DefaultPermissionDef[] = [
  ...adminViewAllPermissions,
  {
    key: PERMISSIONS.manage.support,
    name: "Manage Support",
    module: "Support",
    description: "Can respond to and manage support tickets",
    scope: "admin",
  },
  {
    key: PERMISSIONS.manage.orders,
    name: "Manage Orders",
    module: "Orders",
    description: "Can create, update and cancel orders",
    scope: "admin",
  },
  {
    key: PERMISSIONS.manage.customers,
    name: "Manage Customers",
    module: "Customers",
    description:
      "Can manage customers, businesses, and drivers-related operations",
    scope: "admin",
  },
];

export const adminRoles = [
  "super-admin",
  "admin",
  "support:manager",
  "product:manager",
  "finance:manager",
  "operations:manager",
];
