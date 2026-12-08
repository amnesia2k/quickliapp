import { Schema, model, Document } from "mongoose";
import mongoosePaginate from "mongoose-paginate-v2";
import aggregatePaginate from "mongoose-aggregate-paginate-v2";

// Permission interface
export interface IPermission extends Document {
  key: string[]; // Unique keys for the permission, e.g. ['view:orders']
  name: string; // Human-readable name, e.g. "View Orders"
  module: string; // Main module, e.g. "Orders"
  subModule?: string; // Optional sub-module, e.g. "Order Details"
  description?: string; // Description of what this permission allows
  scope: string; // e.g. "business", "outlet", "global"
}

// Permission schema
const PermissionSchema = new Schema<IPermission>(
  {
    key: {
      type: [String],
      required: true,
      index: true,
    },
    name: {
      type: String,
      required: true,
      index: true,
    },
    module: {
      type: String,
      required: true,
      index: true,
    },
    subModule: {
      type: String,
      index: true,
    },
    description: {
      type: String,
    },
    scope: {
      type: String,
      required: true,
      index: true,
      // e.g. "business", "outlet", "global"
    },
  },
  { timestamps: true },
);

// PermissionSchema.index({ key: 1 }, { unique: true });

PermissionSchema.plugin(aggregatePaginate);
PermissionSchema.plugin(mongoosePaginate);

// Permission model
const Permission = model<IPermission>("Permission", PermissionSchema);

export default Permission;
// --- Example: Simple permissions for a "manager" role ---

/**
 * Example: Permissions for a manager role
 * (You can seed these in your DB or use as a reference)
 */
export const managerPermissions: IPermission[] = [
  // Orders
  {
    key: ["view:orders"],
    name: "View Orders",
    module: "Orders",
    description: "Can view all orders",
    scope: "business",
  } as IPermission,
  {
    key: ["manage:orders"],
    name: "Manage Orders",
    module: "Orders",
    description: "Can create, update, and delete orders",
    scope: "business",
  } as IPermission,

  // Earnings
  {
    key: ["view:earnings"],
    name: "View Earnings",
    module: "Earnings",
    description: "Can view all earnings and reports",
    scope: "business",
  } as IPermission,
  {
    key: ["manage:earnings"],
    name: "Manage Earnings",
    module: "Earnings",
    description: "Can manage earnings (e.g., export, adjust, etc.)",
    scope: "business",
  } as IPermission,

  // Products
  {
    key: ["view:products"],
    name: "View Products",
    module: "Products",
    description: "Can view all products",
    scope: "business",
  } as IPermission,
  {
    key: ["manage:products"],
    name: "Manage Products",
    module: "Products",
    description: "Can create, update, and delete products",
    scope: "business",
  } as IPermission,

  // Staff
  {
    key: ["view:staff"],
    name: "View Staff",
    module: "Staff",
    description: "Can view all staff members",
    scope: "business",
  } as IPermission,
  {
    key: ["manage:staff"],
    name: "Manage Staff",
    module: "Staff",
    description: "Can add, update, and remove staff members",
    scope: "business",
  } as IPermission,
];
