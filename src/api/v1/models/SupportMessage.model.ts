import {
  ObjectId,
  Schema,
  model,
  Document,
  PaginateModel,
  AggregatePaginateModel,
} from "mongoose";

export interface ISupportMessage extends Document {
  ticketId: ObjectId;
  senderType: "user" | "rider" | "outlet" | "admin" | "customer";
  senderId: ObjectId;
  message: string;
  seen: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const SupportMessageSchema = new Schema<ISupportMessage>(
  {
    ticketId: {
      type: Schema.Types.ObjectId,
      ref: "SupportTicket",
      required: true,
      // index: true
    },
    senderType: {
      type: String,
      enum: ["user", "rider", "outlet", "admin", "customer"],
      required: true,
    },
    senderId: { type: Schema.Types.ObjectId, required: true },
    message: { type: String, required: true },
    seen: { type: Boolean, default: false },
  },
  { timestamps: true },
);

export interface ISupportMessageModel
  extends
    PaginateModel<ISupportMessage>,
    AggregatePaginateModel<ISupportMessage> {}

const SupportMessage = model<ISupportMessage, ISupportMessageModel>(
  "SupportMessage",
  SupportMessageSchema,
);

export default SupportMessage;
