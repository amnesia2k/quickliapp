import {
  Schema,
  model,
  Document,
  ObjectId,
  PaginateModel,
  AggregatePaginateModel,
} from "mongoose";
import aggregatePaginate from "mongoose-aggregate-paginate-v2";
import mongoosePaginate from "mongoose-paginate-v2";

export interface IOutletRating extends Document {
  orderId: ObjectId;
  outletId: ObjectId;
  customerId: ObjectId;
  rating: number;
  review?: string;
  discussion: {
    senderType: "customer" | "vendor";
    message: string;
    createdAt: Date;
  }[];
  reported?: {
    reason: string;
    comment?: string;
  };
  createdAt: Date;
  updatedAt: Date;
}

const OutletRatingSchema = new Schema<IOutletRating>(
  {
    orderId: { type: Schema.Types.ObjectId, ref: "Order", required: true },
    outletId: { type: Schema.Types.ObjectId, ref: "Outlet", required: true },
    customerId: { type: Schema.Types.ObjectId, ref: "User", required: true },
    rating: { type: Number, min: 1, max: 5, required: true },
    review: { type: String },
    discussion: [
      {
        senderType: {
          type: String,
          enum: ["customer", "vendor"],
          required: true,
        },
        message: { type: String, required: true },
        createdAt: { type: Date, default: Date.now },
      },
    ],
    reported: {
      reason: { type: String },
      comment: { type: String },
    },
  },
  { timestamps: true },
);

OutletRatingSchema.plugin(aggregatePaginate);
OutletRatingSchema.plugin(mongoosePaginate);

export interface IOrderModel
  extends PaginateModel<IOutletRating>, AggregatePaginateModel<IOutletRating> {}

export default model<IOutletRating, IOrderModel>(
  "OutletRating",
  OutletRatingSchema,
);
