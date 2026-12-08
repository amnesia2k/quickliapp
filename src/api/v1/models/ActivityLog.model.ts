import { ObjectId, Schema, model, Document, PaginateModel } from "mongoose";
import mongoosePaginate from "mongoose-paginate-v2";

export interface IActivityLog extends Document {
  userId: ObjectId;
  userType: "user" | "driver" | "vendor" | "admin";
  title: string;
  description?: string;
  event: string; // e.g., 'LOGIN', 'OPEN_APP', 'ORDER.COMPLETED', 'ADMIN.SETTINGS.UPDATED'
  metadata?: any;
  ip?: string;
  userAgent?: string;
  createdAt: Date;
  updatedAt: Date;
}

const ActivityLogSchema = new Schema<IActivityLog>(
  {
    userId: { type: Schema.Types.ObjectId, required: true },
    userType: {
      type: String,
      enum: ["user", "driver", "vendor", "admin"],
      required: true,
    },
    title: { type: String, required: true },
    description: { type: String },
    event: { type: String, required: true },
    metadata: { type: Schema.Types.Mixed },
    ip: { type: String },
    userAgent: { type: String },
  },
  { timestamps: true },
);

ActivityLogSchema.plugin(mongoosePaginate);

export type IActivityLogModel = PaginateModel<IActivityLog>;

export const ActivityLog = model<IActivityLog, IActivityLogModel>(
  "ActivityLog",
  ActivityLogSchema,
);
