import mongoose, {
  Document,
  model,
  Schema,
  PaginateModel,
  AggregatePaginateModel,
  ObjectId,
} from "mongoose";
import { IEntityType, IEntityTypeValues } from "../types/shared";
import mongoosePaginate from "mongoose-paginate-v2";
import aggregatePaginate from "mongoose-aggregate-paginate-v2";

export interface IReferral extends Document {
  _id: ObjectId;
  userId: ObjectId;
  userType: IEntityType;
  referreeId: ObjectId;
  referreeType: IEntityType;
  code: string;
  earnings: number;
  currency: string;
  status: "active" | "pending" | "expired" | "completed";
  expiresAt: string;
  createdAt: Date;
  updatedAt: Date;
}

const referralSchema = new Schema(
  {
    userId: {
      type: mongoose.Types.ObjectId,
      required: true,
    },
    userType: {
      type: String,
      enum: Object.values(IEntityTypeValues),
      required: true,
      default: "user",
    },
    referreeId: {
      type: mongoose.Types.ObjectId,
      ref: "users",
      required: true,
    },
    code: String,
    referreeType: {
      type: String,
      enum: Object.values(IEntityTypeValues),
      required: true,
      default: "user",
    },
    earnings: {
      type: Number,
      default: 0,
    },
    currency: {
      type: String,
      default: "NGN",
    },
    status: {
      type: String,
      enum: ["active", "pending", "expired", "completed"],
      default: "pending",
    },
    expiresAt: {
      type: Date,
    },
  },
  {
    timestamps: true,
  },
);

referralSchema.index({ userId: 1, userType: 1 });
referralSchema.index({ referreeId: 1, referreeType: 1 });
referralSchema.index({ createdAt: -1 });

referralSchema.plugin(mongoosePaginate);
referralSchema.plugin(aggregatePaginate);

export interface IReferralModel
  extends PaginateModel<IReferral>, AggregatePaginateModel<IReferral> {}

const Referral = model<IReferral, IReferralModel>("referrals", referralSchema);

export default Referral;
