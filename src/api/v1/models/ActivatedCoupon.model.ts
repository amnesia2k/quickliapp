import { Document, model, Schema, Types } from "mongoose";
import { RewardType } from "./Coupon.model";
import { IEntityType, IEntityTypeValues } from "../types/shared";

export enum ActivatedCouponSource {
  COUPON = "COUPON", // from template
  REFERRAL = "REFERRAL", // system generated
}

export interface IActivatedCoupon extends Document {
  couponId?: Types.ObjectId; // optional link to template

  userId: Types.ObjectId;
  userType: IEntityType;

  code?: string; // optional (referrals won’t have)

  rewardType: RewardType;
  value: string;

  source: ActivatedCouponSource;

  applied: boolean;
  appliedAt?: Date;

  orderId?: Types.ObjectId;

  // referral context
  referrerId?: Types.ObjectId;
}

const activatedCouponSchema = new Schema<IActivatedCoupon>(
  {
    couponId: {
      type: Schema.Types.ObjectId,
      ref: "coupons",
    },
    userId: {
      type: Schema.Types.ObjectId,
      required: true,
    },
    userType: {
      type: String,
      enum: Object.values(IEntityTypeValues),
      required: true,
      default: "user",
    },

    code: {
      type: String,
    },

    rewardType: {
      type: String,
      enum: Object.values(RewardType),
      required: true,
    },

    value: {
      type: String,
      required: true,
    },

    source: {
      type: String,
      enum: Object.values(ActivatedCouponSource),
      required: true,
    },

    applied: {
      type: Boolean,
      default: false,
    },

    appliedAt: {
      type: Date,
    },

    orderId: {
      type: Schema.Types.ObjectId,
      ref: "Order",
    },

    referrerId: {
      type: Schema.Types.ObjectId,
      ref: "User",
    },
  },
  {
    timestamps: true,
  },
);

export const ActivatedCoupon = model<IActivatedCoupon>(
  "activated_coupons",
  activatedCouponSchema,
);
