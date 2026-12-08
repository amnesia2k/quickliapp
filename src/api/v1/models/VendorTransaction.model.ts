import {
  Schema,
  model,
  Document,
  PaginateModel,
  AggregatePaginateModel,
  FilterQuery,
} from "mongoose";
import mongoosePaginate from "mongoose-paginate-v2";
import aggregatePaginate from "mongoose-aggregate-paginate-v2";
import { VatMode } from "../services/estimate/estimate.service";
import { ObjectId } from "mongoose";

/**
 * Vendor Transaction Types
 * - order_payment: Payment for one or more orders
 * - refund: Refund to vendor
 * - withdrawal: Vendor withdraws from wallet
 */
export type VendorTransactionType =
  | "order_payment"
  | "refund"
  | "withdrawal"
  | "onboarding_fee"
  | "referral"
  | "loyaltypoint"
  | "adjustment";

/**
 * Transaction Direction
 * - credit: Money in
 * - debit: Money out
 */
export type TransactionDirection = "credit" | "debit";

export interface IVendorTransaction extends Document {
  ownerId: ObjectId;
  userTransactionType: VendorTransactionType;
  transactionType: TransactionDirection;
  amount: number;
  netAmount: number;
  currency: string;
  balanceBefore: number;
  balance: number;
  provider?: string; // e.g., paystack, flutterwave, wallet, etc.
  reference?: string; // Payment reference/ID
  status:
    | "pending"
    | "successful"
    | "failed"
    | "reversed"
    | "scheduled"
    | "declined"
    | "processing";
  providerFee?: number;
  paymentChannel?: string; // e.g., card, bank_transfer, wallet, etc.
  paymentMethod?: string; // e.g., card, bank_transfer, wallet, etc.
  meta?: any; // Any extra info
  orderId?: ObjectId; // Orders involved in this transaction (if any)
  description?: string; // Optional description
  createdAt: Date;
  updatedAt: Date;

  vatMode: VatMode;
  vatAmount: number;
  vatOnCommission: number;
  commissionWht: number;

  commission: {
    commissionType: "percentage" | "flat";
    value: number;
    amount: number;
  };
  serviceFee?: number;
  referralId?: ObjectId;

  withheld: boolean;
  withheldAt: Date;
}

const VendorTransactionSchema = new Schema<IVendorTransaction>(
  {
    ownerId: { type: Schema.Types.ObjectId, ref: "Vendor", required: true },
    userTransactionType: {
      type: String,
      enum: [
        "order_payment",
        "refund",
        "withdrawal",
        "onboarding_fee",
        "referral",
        "loyaltypoint",
        "adjustment",
      ],
      required: true,
    },
    transactionType: {
      type: String,
      enum: ["credit", "debit"],
      required: true,
    },
    amount: { type: Number, required: true },
    netAmount: { type: Number },
    currency: { type: String, required: true, default: "NGN" },
    balanceBefore: { type: Number },
    balance: { type: Number },
    provider: { type: String },
    reference: { type: String },
    status: {
      type: String,
      enum: [
        "successful",
        "pending",
        "scheduled",
        "declined",
        "failed",
        "processing",
        "otp",
      ],
      required: true,
    },
    paymentChannel: { type: String },
    paymentMethod: { type: String },
    // meta: { type: Schema.Types.Mixed },
    orderId: { type: Schema.Types.ObjectId, ref: "Order" },
    description: { type: String },

    commission: {
      commissionType: String,
      value: Number,
      amount: Number,
    },
    vatOnCommission: { type: Number },
    commissionWht: { type: Number },
    serviceFee: { type: Number },
    referralId: { type: Schema.Types.ObjectId, ref: "Referral" },

    withheld: {
      type: Boolean,
      default: false,
    },

    withheldAt: {
      type: Date,
    },
  },
  { timestamps: true },
);

export interface IVendorTransactionModel
  extends
    PaginateModel<IVendorTransaction>,
    AggregatePaginateModel<IVendorTransaction> {}

export interface IVendorTransactionAndQuery extends Partial<IVendorTransaction> {
  query: FilterQuery<IVendorTransaction>;
}

VendorTransactionSchema.plugin(aggregatePaginate);
VendorTransactionSchema.plugin(mongoosePaginate);

const VendorTransaction = model<IVendorTransaction, IVendorTransactionModel>(
  "VendorTransaction",
  VendorTransactionSchema,
);

export default VendorTransaction;
