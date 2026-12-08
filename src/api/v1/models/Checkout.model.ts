import { Schema, model, Document, ObjectId } from "mongoose";
import { EstimateResponse } from "../services/estimate/estimate.service";

export interface ICheckout extends Document {
  userId: ObjectId;
  transactionId?: ObjectId;

  estimate: EstimateResponse; // frozen snapshot used for orders & payouts

  orderIds: ObjectId[]; // orders created from this checkout

  serviceFee: {
    amount: number;
    currency: string;
    processed: boolean; // ← THIS is the key
  };

  payment: {
    provider: "paystack" | "flutterwave" | "wallet";
    amount: number;
    status: "pending" | "paid" | "failed" | "refunded";
  };

  status: "pending" | "completed" | "partially_completed" | "failed";

  couponDiscount?: number;
  itemDiscount?: number;
  appliedCoupons?: string[];

  createdAt: Date;
  updatedAt: Date;
}

const CheckoutSchema = new Schema<ICheckout>(
  {
    userId: { type: Schema.Types.ObjectId, ref: "User", required: true },
    transactionId: { type: Schema.Types.ObjectId, ref: "Transaction" },

    estimate: { type: Object, required: true }, // Store full EstimateResponse snapshot

    orderIds: [{ type: Schema.Types.ObjectId, ref: "Order" }],

    serviceFee: {
      amount: { type: Number, required: true },
      currency: { type: String, required: true },
      processed: { type: Boolean, default: false },
    },

    payment: {
      provider: {
        type: String,
        enum: ["paystack", "flutterwave", "wallet"],
        required: true,
      },
      amount: { type: Number, required: true },
      status: {
        type: String,
        enum: ["pending", "paid", "failed", "refunded"],
        default: "pending",
      },
    },

    status: {
      type: String,
      enum: ["pending", "completed", "partially_completed", "failed"],
      default: "pending",
    },

    couponDiscount: { type: Number },
    itemDiscount: { type: Number },
    appliedCoupons: [{ type: String }],
  },
  { timestamps: true },
);

const Checkout = model<ICheckout>("Checkout", CheckoutSchema);
export default Checkout;
