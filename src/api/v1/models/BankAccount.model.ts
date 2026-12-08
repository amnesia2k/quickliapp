import {
  ObjectId,
  Schema,
  model,
  Document,
  PaginateModel,
  AggregatePaginateModel,
} from "mongoose";
import mongoosePaginate from "mongoose-paginate-v2";
import aggregatePaginate from "mongoose-aggregate-paginate-v2";

export type AccountType =
  | "nuban" // Nigeria bank accounts
  | "ghs_account" // Ghana bank accounts
  | "ach" // US accounts
  | "iban" // Europe
  | "mobile_money" // Mobile wallets (e.g., Momo in Ghana/Kenya)
  | "other"; // fallback

export interface IBankAccount extends Document {
  ownerId: ObjectId; // Reference to User

  ownerType: string; //"Outlet" | "Rider";
  businessId?: ObjectId; // Optional for businesses
  accountName: string;
  accountNumber: string;
  bankName: string;
  bankCode?: string;
  accountType: AccountType; // country-specific type
  currency: string; // e.g., "NGN", "GHS", "USD"
  country: string; // ISO2 e.g., "NG", "GH", "US"
  isVerified: boolean;
  primary: boolean;
  paymentRecipientCode: string;
  createdAt: Date;
  updatedAt: Date;
}

const BankAccountSchema = new Schema<IBankAccount>(
  {
    ownerId: {
      type: Schema.Types.ObjectId,
      required: true,
      refPath: "ownerType",
    },
    ownerType: {
      type: String,
      // enum: ["User", "Outlet"], // dynamic ref
      required: true,
      default: "Outlet",
    },
    businessId: { type: Schema.Types.ObjectId, ref: "Business" },
    accountName: { type: String, required: true },
    accountNumber: { type: String, required: true },
    bankName: { type: String, required: true },
    bankCode: { type: String },
    accountType: {
      type: String,
      enum: ["nuban", "ghs_account", "ach", "iban", "mobile_money", "other"],
      required: true,
    },
    currency: { type: String, required: true, default: "NGN" },
    country: { type: String, required: true, default: "NG" },
    isVerified: { type: Boolean, default: false },
    primary: { type: Boolean, default: false },
    paymentRecipientCode: String,
  },
  { timestamps: true },
);

BankAccountSchema.plugin(mongoosePaginate);
BankAccountSchema.plugin(aggregatePaginate);

export interface IBankAccountModel
  extends PaginateModel<IBankAccount>, AggregatePaginateModel<IBankAccount> {}

const BankAccount = model<IBankAccount, IBankAccountModel>(
  "BankAccount",
  BankAccountSchema,
);

export default BankAccount;
