import { Schema, model, Document, Types } from "mongoose";
import { ILocation, IUser } from "./User.model";

/**
 * RideRequest interface for Mongoose + project.
 */
export interface IRideRequest extends Document {
  driverId: Types.ObjectId;
  userId: Types.ObjectId;
  orderId: Types.ObjectId;
  paymentMethod: string;
  price: number;
  pickup: ILocation;
  dropoff: ILocation;
  rideType: "delivery" | "ride";
  requestedAt: Date;
  expiresAt: Date;
  expiresIn: number;
  distance: number;
  createdAt: Date;
  updatedAt: Date;
}

const LocationSchema = new Schema<ILocation>(
  {
    lat: { type: Number, required: true },
    lng: { type: Number, required: true },
    address: { type: String, required: true },
    city: { type: String, required: true },
    state: { type: String },
    country: { type: String, required: true },
    placeId: { type: String },
  },
  { _id: false },
);

const RideRequestSchema = new Schema<IRideRequest>(
  {
    driverId: {
      type: Schema.Types.ObjectId,
      ref: "Driver",
      required: true,
      index: true,
    },
    userId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    orderId: {
      type: Schema.Types.ObjectId,
      ref: "Orders",
      required: true,
    },
    paymentMethod: {
      type: String,
    },
    price: { type: Number, required: true, default: 0 },
    pickup: { type: LocationSchema, required: true },
    dropoff: { type: LocationSchema, required: true },
    rideType: {
      type: String,
      required: true,
      default: "delivery",
      enum: ["delivery", "ride"],
    },
    requestedAt: { type: Date, required: true, default: Date.now },
    expiresAt: { type: Date, default: Date.now },
    expiresIn: { type: Number, default: 0 },
    distance: Number,
  },
  { timestamps: true },
);

const RideRequest = model<IRideRequest>("RideRequest", RideRequestSchema);
export default RideRequest;
