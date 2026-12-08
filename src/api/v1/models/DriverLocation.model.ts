import mongoose, {
  Schema,
  Document,
  Types,
  PaginateModel,
  AggregatePaginateModel,
} from "mongoose";
import { IGeoLocation } from "../utils/types/location.type";
import mongoosePaginate from "mongoose-paginate-v2";
import aggregatePaginate from "mongoose-aggregate-paginate-v2";

export interface IDriverLocation extends Document {
  driverId: Types.ObjectId | string;
  location: IGeoLocation;
  updatedAt: Date;
  // ILocation fields for type completeness
  address: string;
  city: string;
  state?: string;
  country: string;
  placeId?: string;
}

const DriverLocationSchema = new Schema<IDriverLocation>(
  {
    driverId: { type: Schema.Types.ObjectId, required: true, unique: true },
    location: {
      type: { type: String, enum: ["Point"], default: "Point" },
      coordinates: { type: [Number], required: true, default: [0, 0] }, // [lng, lat]
    },
    address: {
      type: String,
    },
    city: {
      type: String,
    },
    state: {
      type: String,
    },
    country: {
      type: String,
    },
    placeId: { type: String },
  },
  { timestamps: true },
);

// Geospatial index for location queries
DriverLocationSchema.index({ location: "2dsphere" });

DriverLocationSchema.plugin(aggregatePaginate);
DriverLocationSchema.plugin(mongoosePaginate);

export interface IDriverLocationModel
  extends
    PaginateModel<IDriverLocation>,
    AggregatePaginateModel<IDriverLocation> {}

export const DriverLocation = mongoose.model<IDriverLocation>(
  "DriverLocation",
  DriverLocationSchema,
);
