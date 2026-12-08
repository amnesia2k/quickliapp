import mongoose, {
  Schema,
  model,
  Document,
  ObjectId,
  PaginateModel,
  AggregatePaginateModel,
} from "mongoose";
import mongoosePaginate from "mongoose-paginate-v2";
import aggregatePaginate from "mongoose-aggregate-paginate-v2";

export interface ISupportTicket extends Document {
  _id: mongoose.Types.ObjectId;
  senderId: ObjectId;
  senderType: "user" | "rider" | "outlet" | "admin" | "customer";
  category?: "payout" | "order" | "delivery" | "account" | "other";
  subject?: string;
  description: string;
  status: "open" | "in_progress" | "resolved" | "closed";
  priority: "low" | "medium" | "high";
  // messages: [{ type: Schema.Types.ObjectId, ref: "SupportMessage" }],
  createdAt: Date;
  updatedAt: Date;
}

const SupportTicketSchema = new Schema<ISupportTicket>(
  {
    senderId: { type: Schema.Types.ObjectId, required: true },
    senderType: {
      type: String,
      enum: ["user", "rider", "outlet", "admin", "customer"],
      required: true,
    },
    category: {
      type: String,
      enum: ["payout", "order", "delivery", "account", "other"],
      default: "other",
    },
    subject: { type: String },
    description: { type: String },
    status: {
      type: String,
      enum: ["open", "in_progress", "resolved", "closed"],
      default: "open",
    },
    priority: {
      type: String,
      enum: ["low", "medium", "high"],
      default: "low",
    },
    // statusLog: [{
    //   status: { type: String, required: true },
    //   timestamp: { type: Date, required: true, default: () => Date.now() },
    // }],

    // resolutionTime: { type: Number, default: 0 }, // minutes

    //messages: [{ type: Schema.Types.ObjectId, ref: "SupportMessage" }],
  },
  { timestamps: true },
);

export interface ISupportTicketModel
  extends
    PaginateModel<ISupportTicket>,
    AggregatePaginateModel<ISupportTicket> {}

SupportTicketSchema.plugin(mongoosePaginate);
SupportTicketSchema.plugin(aggregatePaginate);

const SupportTicket = model<ISupportTicket, ISupportTicketModel>(
  "SupportTicket",
  SupportTicketSchema,
);

export default SupportTicket;
