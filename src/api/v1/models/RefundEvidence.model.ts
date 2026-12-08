import {
  AggregatePaginateModel,
  Document,
  ObjectId,
  PaginateModel,
  Schema,
  model,
} from "mongoose";
import aggregatePaginate from "mongoose-aggregate-paginate-v2";
import mongoosePaginate from "mongoose-paginate-v2";

export interface IRefundEvidence extends Document {
  orderId: ObjectId;
  reason?: string;
  evidence?: string[];
  amount?: number;
  transactionId?: ObjectId;
  reference?: string;
  supportTicketId?: ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const RefundEvidenceSchema = new Schema<IRefundEvidence>(
  {
    orderId: {
      type: Schema.Types.ObjectId,
      ref: "Order",
      required: true,
      unique: true,
    },
    reason: { type: String },
    evidence: { type: [String], default: [] },
    amount: { type: Number },
    transactionId: { type: Schema.Types.ObjectId, ref: "Transaction" },
    reference: { type: String },
    supportTicketId: { type: Schema.Types.ObjectId, ref: "SupportTicket" },
  },
  { timestamps: true },
);

export interface IRefundEvidenceModel
  extends
    PaginateModel<IRefundEvidence>,
    AggregatePaginateModel<IRefundEvidence> {}

RefundEvidenceSchema.plugin(aggregatePaginate);
RefundEvidenceSchema.plugin(mongoosePaginate);

const RefundEvidence = model<IRefundEvidence, IRefundEvidenceModel>(
  "RefundEvidence",
  RefundEvidenceSchema,
);

export default RefundEvidence;
