import { Document, model, Schema } from "mongoose";
import { RewardType } from "./promocodes.model";

export interface IActivatedPromoCode extends Document {
  id: string;
  promoCodeId: string;
  userId: string;
  //   remaining: number;
  code: string;
  rewardType: RewardType;
  value: string;
  applied: boolean;
}

const activatedPromoCodeSchema = new Schema<IActivatedPromoCode>(
  {
    promoCodeId: { type: String, required: true },
    userId: { type: String, required: true },
    code: { type: String, required: true },
    rewardType: {
      type: String,
      enum: Object.values(RewardType),
      required: true,
    },
    value: { type: String, required: true },
    applied: { type: Boolean, default: false },
  },
  {
    timestamps: true,
  },
);

const ActivatedPromoCode = model<IActivatedPromoCode>(
  "ActivatedPromoCode",
  activatedPromoCodeSchema,
);

export default ActivatedPromoCode;
