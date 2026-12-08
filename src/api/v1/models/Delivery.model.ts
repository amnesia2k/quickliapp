import { Schema, model, Document, Types } from "mongoose";
import { ILocation } from "../utils/types/location.type";

import aggregatePaginate from "mongoose-aggregate-paginate-v2";
import mongoosePaginate from "mongoose-paginate-v2";
import { PaginateModel } from "mongoose";
import { AggregatePaginateModel } from "mongoose";

type DateString = Date | string;

/**
 * Delivery interface for Mongoose
 */
export interface IDelivery extends Document {
  ref: string;
  userId?: Types.ObjectId;
  driverId: Types.ObjectId;
  createdAt: Date;
  pickup: ILocation | null;
  dropoff: ILocation | null;
  timeline: { status: string; timestamp: Date }[];
  completed: boolean;
  cancelled: boolean;
  cancelledBy: null | "user" | "driver" | "vendor" | "admin";
  parcelPickedUp: boolean;
  parcelPickedUpTimestamp: DateString | null;
  parcelDelivered: boolean;
  parcelDeliveredTimestamp: DateString | null;
  paymentMethod: string;
  price: number;
  paid: boolean;
  paymentWithheld?: boolean;
  rideType: "ride" | "delivery";
  fee?: number;
  rideStarted?: boolean;
  rideStartedTimestamp?: DateString | null;
  transactionId?: string | null;
  orderId?: Types.ObjectId;

  order: any;
  outlet: any;
}

/**
 * For sub-doc location
 */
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

const TimelineEntrySchema = new Schema(
  {
    status: { type: String, required: true },
    timestamp: { type: Date, required: true, default: () => Date.now() },
  },
  { _id: false },
);

const DeliverySchema = new Schema<IDelivery>(
  {
    _id: {
      type: Schema.Types.ObjectId,
      required: true,
    },
    ref: { type: String, required: true },
    userId: {
      type: Schema.Types.ObjectId,
      ref: "users",
      index: true,
    },
    driverId: {
      type: Schema.Types.ObjectId,
      ref: "Driver",
      required: true,
      index: true,
    },
    orderId: {
      type: Schema.Types.ObjectId,
      ref: "Order",
      // required: true,
      // index: true,
    },
    createdAt: { type: Date, default: Date.now },
    pickup: { type: LocationSchema, required: false, default: null },
    dropoff: { type: LocationSchema, required: false, default: null },
    timeline: [TimelineEntrySchema],
    completed: { type: Boolean, required: true, default: false },
    cancelled: { type: Boolean, required: true, default: false },
    cancelledBy: {
      type: String,
      enum: [null, "user", "driver", "admin", "vendor"],
      default: null,
    },
    parcelPickedUp: { type: Boolean, required: true, default: false },
    parcelPickedUpTimestamp: { type: Date, default: null },
    parcelDelivered: { type: Boolean, required: true, default: false },
    parcelDeliveredTimestamp: { type: Date, default: null },
    paymentMethod: {
      type: String,
      // required: true,
      // default: "cash",
      // enum: ["cash", "card"],
    },
    price: { type: Number, required: true, default: 0 },
    paid: { type: Boolean, required: true, default: false },
    paymentWithheld: { type: Boolean },
    rideType: {
      type: String,
      required: true,
      enum: ["ride", "delivery"],
      default: "delivery",
    },
    fee: { type: Number },
    rideStarted: { type: Boolean, default: false },
    rideStartedTimestamp: { type: Date, default: null },
    transactionId: { type: String, default: null },
  },
  {
    _id: false,
    id: true,
    timestamps: true,
    toJSON: { virtuals: true },
    toObject: { virtuals: true },
  },
);

DeliverySchema.virtual("user", {
  ref: "users",
  localField: "userId",
  foreignField: "_id",
  justOne: true,
  options: { select: "fullname phone profilePicture" },
});

DeliverySchema.virtual("order", {
  ref: "Order",
  localField: "orderId",
  foreignField: "_id",
  justOne: true,
  options: { select: "items outletId" },
});

/**
 * Pre-save hook:
 * Adds to timeline when relevant status fields change, or on creation
 */
DeliverySchema.pre<IDelivery>("save", async function (next) {
  if (this.isNew) {
    this.timeline.push({ status: "created", timestamp: new Date() });
    if (this.parcelPickedUp) {
      this.timeline.push({ status: "parcel-picked-up", timestamp: new Date() });
    }
    if (this.parcelDelivered) {
      this.timeline.push({ status: "parcel-delivered", timestamp: new Date() });
    }
    if (this.completed) {
      this.timeline.push({ status: "completed", timestamp: new Date() });
    }
    if (this.cancelled) {
      this.timeline.push({ status: "cancelled", timestamp: new Date() });
    }
  } else {
    // Only record timeline for status transitions
    const prev = await (this.constructor as any)
      .findOne({ _id: this._id })
      .lean();
    if (prev) {
      if (!prev.parcelPickedUp && this.parcelPickedUp) {
        this.timeline.push({
          status: "parcel-picked-up",
          timestamp: new Date(),
        });
      }
      if (!prev.parcelDelivered && this.parcelDelivered) {
        this.timeline.push({
          status: "parcel-delivered",
          timestamp: new Date(),
        });
      }
      if (!prev.completed && this.completed) {
        this.timeline.push({ status: "completed", timestamp: new Date() });
      }
      if (!prev.cancelled && this.cancelled) {
        this.timeline.push({ status: "cancelled", timestamp: new Date() });
      }
    }
  }
  next();
});

/**
 * Pre-findOneAndUpdate hook:
 * Ensures timeline is updated on status change through updates
 */
DeliverySchema.pre<any>("findOneAndUpdate", async function (next) {
  const update = this.getUpdate() as any;
  if (!update) return next();

  const docToUpdate = await this.model.findOne(this.getQuery()).lean();
  if (!docToUpdate) return next();

  // If parcelPickedUp changes
  if (
    update.hasOwnProperty("parcelPickedUp") &&
    !docToUpdate.parcelPickedUp &&
    update.parcelPickedUp
  ) {
    this.updateOne({
      $push: {
        timeline: { status: "parcel-picked-up", timestamp: new Date() },
      },
    });
  }
  // If parcelDelivered changes
  if (
    update.hasOwnProperty("parcelDelivered") &&
    !docToUpdate.parcelDelivered &&
    update.parcelDelivered
  ) {
    this.updateOne({
      $push: {
        timeline: { status: "parcel-delivered", timestamp: new Date() },
      },
    });
  }
  // If completed changes
  if (
    update.hasOwnProperty("completed") &&
    !docToUpdate.completed &&
    update.completed
  ) {
    this.updateOne({
      $push: { timeline: { status: "completed", timestamp: new Date() } },
    });
  }
  // If cancelled changes
  if (
    update.hasOwnProperty("cancelled") &&
    !docToUpdate.cancelled &&
    update.cancelled
  ) {
    this.updateOne({
      $push: { timeline: { status: "cancelled", timestamp: new Date() } },
    });
  }
  next();
});

DeliverySchema.plugin(mongoosePaginate);
DeliverySchema.plugin(aggregatePaginate);

export interface IDeliveryModel
  extends PaginateModel<IDelivery>, AggregatePaginateModel<IDelivery> {}

const Delivery = model<IDelivery, IDeliveryModel>("Delivery", DeliverySchema);
export default Delivery;
