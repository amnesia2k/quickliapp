import {
  AggregatePaginateModel,
  Document,
  model,
  ObjectId,
  PaginateModel,
  Schema,
} from "mongoose";
import aggregatePaginate from "mongoose-aggregate-paginate-v2";
import mongoosePaginate from "mongoose-paginate-v2";

export interface IFavouriteOutlet extends Document {
  userId: ObjectId;
  outletId: ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

export interface IFavouriteOutletModel
  extends
    PaginateModel<IFavouriteOutlet>,
    AggregatePaginateModel<IFavouriteOutlet> {}

const FavouriteOutletSchema = new Schema<IFavouriteOutlet>(
  {
    userId: {
      type: Schema.Types.ObjectId,
      ref: "users",
      required: true,
    },
    outletId: {
      type: Schema.Types.ObjectId,
      ref: "Outlet",
      required: true,
    },
  },
  { timestamps: true },
);

FavouriteOutletSchema.index({ userId: 1, outletId: 1 }, { unique: true });

FavouriteOutletSchema.plugin(mongoosePaginate);
FavouriteOutletSchema.plugin(aggregatePaginate);

const FavouriteOutlet = model<IFavouriteOutlet, IFavouriteOutletModel>(
  "FavouriteOutlet",
  FavouriteOutletSchema,
);

export default FavouriteOutlet;
