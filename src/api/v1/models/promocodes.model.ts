import mongoose, { Document, Schema } from "mongoose";
import mongoosePaginate from "mongoose-paginate-v2";

export enum PromoCodeType {
  organization = "organization",
  influencer = "influencer",
}
export enum RewardType {
  CREDIT_WALLET = "CREDIT_WALLET",
}

export interface IPromoCodes extends Document {
  code: string;
  type: "organization" | "influencer";
  rewardType: RewardType;
  createdFor: "Migrapay" | "Influencer Name";
  minTransactionAmount: number;
  value: string;
  maxUsageLimit: number;
  currentUsage: number;
  isActive: boolean;
  description: string;
  target: "existing" | "new" | "all";
  startDate: string;
  endDate: string;
  isDefault: boolean;
}

const promoCodeSchema = new Schema<IPromoCodes>(
  {
    code: { type: String, required: true, unique: true },
    type: {
      type: String,
      enum: Object.values(PromoCodeType),
      required: true,
    },
    rewardType: {
      type: String,
      enum: Object.values(RewardType),
      required: true,
    },
    createdFor: {
      type: String,
      required: true,
    },
    description: {
      type: String,
    },
    target: {
      type: String,
      enum: ["existing", "new", "all"],
      default: "all",
    },
    minTransactionAmount: { type: Number },
    value: { type: String, required: true },
    maxUsageLimit: { type: Number, required: true },
    currentUsage: { type: Number, default: 0 },
    isActive: { type: Boolean, default: true },
    startDate: { type: String, required: true },
    endDate: { type: String, required: true },
    isDefault: { type: Boolean, default: false },
  },
  {
    timestamps: true,
  },
);

promoCodeSchema.plugin(mongoosePaginate);

const PromoCode = mongoose.model<IPromoCodes>("promo_codes", promoCodeSchema);

export default PromoCode;
