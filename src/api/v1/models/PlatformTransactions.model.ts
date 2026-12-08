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
 * Platform Transaction Types
 * - vendor_commission: Commission collected from vendor sales
 * - rider_commission: Commission collected from rider delivery fees
 * - user_servicefee: Service fee collected from users
 * - rider_cancellation_fee: Fee collected from riders for cancellation
 */
export type PlatformTransactionType =
  | "vendor_commission"
  | "rider_commission"
  | "user_servicefee"
  | "rider_cancellation_fee"
  | "vendor_servicefee"
  | "coupon_reward"
  | "referral_reward"
  | "promotion_reward"
  | "adjustment";

/**
 * Transaction Direction
 * - credit: Money in (Revenue for Platform)
 * - debit: Money out
 */
export type TransactionDirection = "credit" | "debit";

export interface IPlatformTransaction extends Document {
  // No ownerId as this is a platform record

  userTransactionType: PlatformTransactionType;
  transactionType: TransactionDirection;

  amount: number; // The commission or fee amount
  netAmount: number; // Usually same as amount for platform revenue, or after gateway fees
  currency: string;

  // Contextual Financials
  grossSales: number; // The total value of the order/delivery from which commission was taken
  grossProfit?: number; // Gross profit for the platform (if applicable/calculated)
  vatOnProfit?: number; // VAT portion of the commission/profit
  vatOnCommission?: number; // VAT on the commission specifically
  vatOnServiceFee?: number; // VAT on the user service fee specifically

  reference?: string; // Payment reference/ID
  status:
    | "pending"
    | "successful"
    | "failed"
    | "reversed"
    | "scheduled"
    | "declined"
    | "processing";

  provider?: string; // e.g., paystack, flutterwave, internal
  paymentChannel?: string;
  paymentMethod?: string;

  meta?: any; // Any extra info
  orderId?: ObjectId; // Order reference
  description?: string;

  createdAt: Date;
  updatedAt: Date;

  commission: {
    commissionType: "percentage" | "flat";
    value: number; // The % or flat value used
    amount: number; // The calculated commission amount
  };
  wht: number;

  transactionId?: ObjectId; // Reference to the source transaction (VendorTransaction, DriverTransaction, etc.)
  transactionEntityType?:
    | "VendorTransaction"
    | "DriverTransaction"
    | "Checkout";
}

const PlatformTransactionSchema = new Schema<IPlatformTransaction>(
  {
    userTransactionType: {
      type: String,
      enum: [
        "vendor_commission",
        "rider_commission",
        "user_servicefee",
        "rider_cancellation_fee",
        "vendor_servicefee",
        "coupon_reward",
        "referral_reward",
        "promotion_reward",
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

    // Financial Context
    grossSales: { type: Number }, // Handles both vendor Sales and rider DeliveryFee
    grossProfit: { type: Number },
    vatOnProfit: { type: Number },
    vatOnCommission: { type: Number },
    vatOnServiceFee: { type: Number },

    reference: { type: String },
    provider: { type: String },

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
      required: true,
      default: "pending",
    },

    paymentChannel: { type: String },
    paymentMethod: { type: String },

    orderId: { type: Schema.Types.ObjectId, ref: "Order" },
    description: { type: String },
    meta: { type: Schema.Types.Mixed },

    commission: {
      commissionType: { type: String, enum: ["percentage", "flat"] },
      value: { type: Number },
      amount: { type: Number },
    },
    wht: { type: Number },

    transactionId: { type: Schema.Types.ObjectId },
    transactionEntityType: {
      type: String,
      enum: ["VendorTransaction", "DriverTransaction", "Checkout"],
    },
  },
  { timestamps: true },
);

export interface IPlatformTransactionModel
  extends
    PaginateModel<IPlatformTransaction>,
    AggregatePaginateModel<IPlatformTransaction> {}

export interface IPlatformTransactionAndQuery extends Partial<IPlatformTransaction> {
  query: FilterQuery<IPlatformTransaction>;
}

PlatformTransactionSchema.plugin(aggregatePaginate);
PlatformTransactionSchema.plugin(mongoosePaginate);

const PlatformTransaction = model<
  IPlatformTransaction,
  IPlatformTransactionModel
>("PlatformTransaction", PlatformTransactionSchema);

export default PlatformTransaction;
