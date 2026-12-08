import { Schema, model, Document, ObjectId } from "mongoose";
import aggregatePaginate from "mongoose-aggregate-paginate-v2";
import mongoosePaginate from "mongoose-paginate-v2";

export interface IRiderRating extends Document {
  orderId: ObjectId;
  riderId: ObjectId;
  customerId: ObjectId;
  rating: number;
  review?: string;
  reported?: {
    reason: string;
    comment?: string;
  };
  createdAt: Date;
  updatedAt: Date;
}

const RiderRatingSchema = new Schema<IRiderRating>(
  {
    orderId: { type: Schema.Types.ObjectId, ref: "Order", required: true },
    riderId: { type: Schema.Types.ObjectId, ref: "Rider", required: true },
    customerId: { type: Schema.Types.ObjectId, ref: "User", required: true },
    rating: { type: Number, min: 1, max: 5, required: true },
    review: { type: String },
    reported: {
      reason: { type: String },
      comment: { type: String },
    },
  },
  { timestamps: true },
);

RiderRatingSchema.plugin(aggregatePaginate);
RiderRatingSchema.plugin(mongoosePaginate);

export default model<IRiderRating>("RiderRating", RiderRatingSchema);
