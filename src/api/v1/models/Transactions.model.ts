import {
  ObjectId,
  Schema,
  model,
  Document,
  PaginateModel,
  AggregatePaginateModel,
  FilterQuery,
} from "mongoose";
import mongoosePaginate from "mongoose-paginate-v2";
import aggregatePaginate from "mongoose-aggregate-paginate-v2";

/**
 * Transaction Types
 * - deposit: User adds money to wallet
 * - order_payment: User pays for one or more orders
 * - refund: Refund to user
 * - withdrawal: User withdraws from wallet
 * - adjustment: Admin/manual adjustment
 */
export type TransactionType =
  | "deposit"
  | "order_payment"
  | "refund"
  | "withdrawal"
  | "referral"
  | "loyaltypoint"
  | "adjustment";

/**
 * Transaction Direction
 * - credit: Money in
 * - debit: Money out
 */
export type TransactionDirection = "credit" | "debit";

export interface ITransaction extends Document {
  userId: ObjectId;
  userTransactionType: TransactionType;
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
  orderIds?: string[]; // Orders paid for in this transaction (if any)
  description?: string; // Optional description
  referralId?: ObjectId;
  couponDiscount?: number; // Discount from coupon/referral
  itemDiscount?: number; // Total product-level discount
  appliedCoupons?: string[]; // IDs of ActivatedCoupons used
  createdAt: Date;
  updatedAt: Date;
}

const TransactionSchema = new Schema<ITransaction>(
  {
    userId: { type: Schema.Types.ObjectId, ref: "User", required: true },
    userTransactionType: {
      type: String,
      enum: [
        "deposit",
        "order_payment",
        "refund",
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
      ],
      //   default: 'successful',
      required: true,
    },
    paymentChannel: { type: String },
    paymentMethod: { type: String },
    // meta: { type: Schema.Types.Mixed },
    orderIds: [{ type: String, ref: "Order" }],
    description: { type: String },
    referralId: { type: Schema.Types.ObjectId, ref: "Referral" },
    couponDiscount: { type: Number },
    itemDiscount: { type: Number },
    appliedCoupons: [{ type: String }],
  },
  { timestamps: true },
);

export interface ITransactionModel
  extends PaginateModel<ITransaction>, AggregatePaginateModel<ITransaction> {}

export interface ITransactionAndQuery extends Partial<ITransaction> {
  query: FilterQuery<ITransaction>;
}

TransactionSchema.plugin(aggregatePaginate);
TransactionSchema.plugin(mongoosePaginate);

const Transaction = model<ITransaction, ITransactionModel>(
  "Transaction",
  TransactionSchema,
);

export default Transaction;
