import mongoose, { Document, Schema } from "mongoose";
import mongoosePaginate from "mongoose-paginate-v2";

export enum RewardType {
  CREDIT_WALLET = "CREDIT_WALLET",
  ORDER_DISCOUNT = "ORDER_DISCOUNT",
}

export enum CouponSource {
  SYSTEM = "SYSTEM",
  CODE = "CODE",
  REFERRAL = "REFERRAL",
}

export interface ICoupon extends Document {
  code?: string; // optional now

  rewardType: RewardType;
  value: number;

  source: CouponSource;

  createdFor: string; // QuickliApp / Influencer
  description?: string;

  minTransactionAmount?: number;

  maxUsageLimit: number;
  currentUsage: number;

  isActive: boolean;

  target: "existing" | "new" | "all";

  startDate: Date;
  endDate: Date;

  isDefault: boolean;
}

const couponSchema = new Schema<ICoupon>(
  {
    code: {
      type: String,
      unique: true,
      sparse: true, // allows nulls (important)
    },

    rewardType: {
      type: String,
      enum: Object.values(RewardType),
      required: true,
    },

    value: {
      type: Number,
      required: true,
    },

    source: {
      type: String,
      enum: Object.values(CouponSource),
      required: true,
    },

    createdFor: {
      type: String,
      required: true,
    },

    description: String,

    minTransactionAmount: Number,

    maxUsageLimit: {
      type: Number,
      required: true,
    },

    currentUsage: {
      type: Number,
      default: 0,
    },

    isActive: {
      type: Boolean,
      default: true,
    },

    target: {
      type: String,
      enum: ["existing", "new", "all"],
      default: "all",
    },

    startDate: {
      type: Date,
      required: true,
    },

    endDate: {
      type: Date,
      required: true,
    },

    isDefault: {
      type: Boolean,
      default: false,
    },
  },
  {
    timestamps: true,
  },
);

couponSchema.plugin(mongoosePaginate);

export const Coupon = mongoose.model<ICoupon>("coupons", couponSchema);
