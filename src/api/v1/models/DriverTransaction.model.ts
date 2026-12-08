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
 * Driver Transaction Types
 * - delivery_payment: Receives payment for a delivery
 * - refund: Refund to driver
 * - withdrawal: Driver withdraws from wallet
 * - adjustment: Admin/manual adjustment for driver
 */
export type DriverTransactionType =
  | "delivery_payment"
  | "refund"
  | "withdrawal"
  | "adjustment"
  | "tip"
  | "referral"
  | "penalty_fee"
  | "loyaltypoint";

/**
 * Transaction Direction
 * - credit: Money in
 * - debit: Money out
 */
export type TransactionDirection = "credit" | "debit";

export interface IDriverTransaction extends Document {
  driverId: ObjectId;
  driverTransactionType: DriverTransactionType;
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
  deliveryId?: string; // Deliveries paid for in this transaction (if any)
  description?: string; // Optional description
  parentTransactionId?: ObjectId; // Parent transaction ID

  withheld: boolean;
  withheldAt: Date;
  // commission: number;
  // commissionPercentage: number;
  commission: {
    commissionType: "percentage" | "flat";
    value: number;
    amount: number;
  };
  referralId?: ObjectId;

  createdAt: Date;
  updatedAt: Date;
}

const DriverTransactionSchema = new Schema<IDriverTransaction>(
  {
    driverId: { type: Schema.Types.ObjectId, ref: "Driver", required: true },
    driverTransactionType: {
      type: String,
      enum: [
        "delivery_payment",
        "refund",
        "withdrawal",
        "adjustment",
        "penalty_fee",
        "referral",
        "loyaltypoint",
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
        "reversed",
      ],
      required: true,
    },
    paymentChannel: { type: String },
    paymentMethod: { type: String },
    meta: { type: Schema.Types.Mixed },
    deliveryId: String,
    description: { type: String },
    parentTransactionId: { type: Schema.Types.ObjectId },
    commission: {
      commissionType: String,
      value: Number,
      amount: Number,
    },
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

export interface IDriverTransactionModel
  extends
    PaginateModel<IDriverTransaction>,
    AggregatePaginateModel<IDriverTransaction> {}

export interface IDriverTransactionAndQuery extends Partial<IDriverTransaction> {
  query: FilterQuery<IDriverTransaction>;
}

DriverTransactionSchema.plugin(aggregatePaginate);
DriverTransactionSchema.plugin(mongoosePaginate);

const DriverTransaction = model<IDriverTransaction, IDriverTransactionModel>(
  "DriverTransaction",
  DriverTransactionSchema,
);

export default DriverTransaction;
