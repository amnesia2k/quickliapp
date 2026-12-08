export const PERMISSIONS = {
  view: {
    orders: "view:orders",
    products: "view:products",
    earnings: "view:earnings",
    staff: "view:staff",
    customers: "view:customers",
    support: "view:support",
  },
  manage: {
    orders: "manage:orders",
    products: "manage:products",
    earnings: "manage:earnings",
    staff: "manage:staff",
    // users: "manage:users",
    customers: "manage:customers",
    support: "manage:support",
    permissions: "manage:permissions",
  },
} as const;

export type PermissionAction = keyof typeof PERMISSIONS; // 'view' | 'manage'
export type PermissionModule =
  | keyof (typeof PERMISSIONS)["view"]
  | keyof (typeof PERMISSIONS)["manage"];

// Union of all concrete permission string values
export type PermissionKey =
  | (typeof PERMISSIONS)["view"][keyof (typeof PERMISSIONS)["view"]]
  | (typeof PERMISSIONS)["manage"][keyof (typeof PERMISSIONS)["manage"]];

// Flat list (useful for enums-like iteration or validation)
export const ALL_PERMISSION_KEYS = [
  PERMISSIONS.view.orders,
  PERMISSIONS.manage.orders,
  PERMISSIONS.view.products,
  PERMISSIONS.manage.products,
  PERMISSIONS.view.earnings,
  PERMISSIONS.manage.earnings,
  PERMISSIONS.view.staff,
  PERMISSIONS.manage.staff,
  PERMISSIONS.view.support,
  PERMISSIONS.manage.support,
  PERMISSIONS.view.customers,
  PERMISSIONS.manage.customers,
  PERMISSIONS.manage.permissions,
] as const;

export type AnyPermissionKey = (typeof ALL_PERMISSION_KEYS)[number];
