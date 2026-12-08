import mongoose, { Schema, Document, Types } from "mongoose";
import mongoosePaginate from "mongoose-paginate-v2";
import aggregatePaginate from "mongoose-aggregate-paginate-v2";

export type ActivityType =
  | "order"
  | "payout"
  | "review"
  | "account"
  | "document"
  | "promotion"
  | "system_alert"
  | "support"
  | "ride_request";

export enum ActivityTypeValues {
  rideRequest = "ride_request",
  Order = "order",
  Payout = "payout",
  Review = "review",
  Account = "account",
  Document = "document",
  Promotion = "promotion",
  SystemAlert = "system_alert",
  Support = "support",
}

export type ReceiverType =
  | "user"
  | "vendor"
  | "admin"
  | "driver"
  | "staff"
  | "outlet";

export interface INotification extends Document {
  receiverId: Types.ObjectId;
  receiverType: ReceiverType;
  activityType: ActivityType;
  title: string;
  message: string;
  referenceId?: Types.ObjectId;
  reference?: string;
  read?: boolean;
  createdAt: Date;
  updatedAt: Date;
  // meta?: Record<string, any>;
}

const NotificationSchema = new Schema<INotification>(
  {
    receiverId: { type: Schema.Types.ObjectId, required: true, index: true },
    receiverType: {
      type: String,
      required: true,
      enum: ["user", "vendor", "admin", "driver", "staff", "outlet"],
      index: true,
    },
    activityType: {
      type: String,
      required: true,
      enum: [
        "order",
        "payout",
        "review",
        "account",
        "document",
        "promotion",
        "system_alert",
        "ride_request",
        "support",
      ],
    },
    title: { type: String, required: true },
    message: { type: String, required: true },
    referenceId: { type: Schema.Types.ObjectId },
    reference: { type: String },
    read: { type: Boolean, default: false },
    // meta: { type: Schema.Types.Mixed } // Uncomment if you want meta/info field
  },
  { timestamps: true },
);

NotificationSchema.plugin(aggregatePaginate);
NotificationSchema.plugin(mongoosePaginate);

const Notification = mongoose.model<INotification>(
  "Notification",
  NotificationSchema,
);

export default Notification;
