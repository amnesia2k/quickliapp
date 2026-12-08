import { Schema, model, Document, Types } from "mongoose";
import mongoosePaginate from "mongoose-paginate-v2";
import aggregatePaginate from "mongoose-aggregate-paginate-v2";

/**
 * RoleType and RoleStatus enums.
 * You can move these to a separate file if needed.
 */
export enum RoleType {
  admin = "admin",
  manager = "manager",
  support = "support",
  custom = "custom",
}
export enum RoleStatus {
  active = "active",
  inactive = "inactive",
}

/**
 * Role interface
 */
export interface IRole extends Document {
  name: string;
  permissions: Types.ObjectId[];
  type: RoleType;
  entity?: Types.ObjectId;
  entityType?: string;
  status: RoleStatus;
  createdAt: Date;
  updatedAt: Date;
}

/**
 * Role schema
 */
const RoleSchema = new Schema<IRole>(
  {
    name: { type: String, required: true },
    permissions: [
      {
        type: Schema.Types.ObjectId,
        ref: "Permission",
        required: true,
      },
    ],
    type: {
      type: String,
      enum: Object.values(RoleType),
      default: RoleType.custom,
    },
    entity: {
      type: Schema.Types.ObjectId,
      // ref: "Business", // or "Outlet" or whatever entity this role is attached to
      // index: true,
    },
    entityType: {
      type: String,
      enum: ["Business", "Admin"], // Add other entity types as needed
      index: true,
    },
    status: {
      type: String,
      enum: Object.values(RoleStatus),
      default: RoleStatus.active,
    },
  },
  { timestamps: true },
);

RoleSchema.index({ name: 1, entity: 1 }, { unique: true });

RoleSchema.plugin(mongoosePaginate);
RoleSchema.plugin(aggregatePaginate);

const Role = model<IRole>("Role", RoleSchema);

export default Role;
