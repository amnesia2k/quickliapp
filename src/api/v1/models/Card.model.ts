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

/**
 * Card Authorization Info (Paystack)
 * Example fields from Paystack charge.success event:
 * - authorization_code: string
 * - bin: string
 * - last4: string
 * - exp_month: string
 * - exp_year: string
 * - channel: string
 * - card_type: string
 * - bank: string
 * - country_code: string
 * - brand: string
 * - reusable: boolean
 * - signature: string
 * - account_name: string | null
 * - receiver_bank_account_number: string | null
 * - receiver_bank: string | null
 */

export interface ICard extends Document {
  userId?: ObjectId; // Optionally link to user
  email?: string;
  authorizationCode: string;
  bin: string;
  last4: string;
  expMonth: string;
  expYear: string;
  channel: string;
  cardType: string;
  bank: string;
  countryCode: string;
  brand: string;
  signature: string;
  accountName?: string | null;
  receiverBankAccountNumber?: string | null;
  receiverBank?: string | null;
  isDefault: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const CardSchema = new Schema<ICard>(
  {
    userId: { type: Schema.Types.ObjectId, ref: "User" },
    email: { type: String },
    authorizationCode: { type: String, required: true, unique: true },
    bin: { type: String, required: true },
    last4: { type: String, required: true },
    expMonth: { type: String, required: true },
    expYear: { type: String, required: true },
    channel: { type: String },
    cardType: { type: String, required: true },
    bank: { type: String, required: true },
    countryCode: { type: String },
    brand: { type: String, required: true },
    signature: { type: String, required: true },
    accountName: { type: String, default: null },
    receiverBankAccountNumber: { type: String, default: null },
    receiverBank: { type: String, default: null },
    isDefault: { type: Boolean, default: false },
  },
  { timestamps: true },
);

// // Static method to abstract creation with mapping
// CardSchema.statics.createFromRaw = async function (raw: any) {
//   const mapped = mapToCamelCase(raw);
//   return this.create(mapped);
// };

CardSchema.methods.toJSON = function () {
  const cart = this.toObject();
  delete cart.authorizationCode;
  delete cart.bin;
  delete cart.expMonth;
  delete cart.expYear;
  delete cart.signature;

  return cart;
};

export interface ICardModel
  extends PaginateModel<ICard>, AggregatePaginateModel<ICard> {}

// CardSchema.plugin(mongoosePaginate);
// CardSchema.plugin(aggregatePaginate);

const Card = model<ICard, ICardModel>("Card", CardSchema);

export default Card;
