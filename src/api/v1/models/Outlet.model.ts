import {
  ObjectId,
  Schema,
  model,
  Document,
  PaginateModel,
  AggregatePaginateModel,
} from "mongoose";
import { ILocation } from "./User.model";
import { IGeoLocation } from "../utils/types/location.type";
import mongoosePaginate from "mongoose-paginate-v2";
import aggregatePaginate from "mongoose-aggregate-paginate-v2";

export interface IOutlet extends Document {
  _id: ObjectId;
  id: string;
  businessId: ObjectId; // Reference to parent Business
  // outletId: ObjectId; // Reference to parent Business
  name: string; // Outlet name (e.g., "Lekki Branch")
  phone?: string;
  email?: string;
  // managerId?: ObjectId; // Reference to Staff (optional)
  location: ILocation;

  totalRating: number;
  averageRating: number;

  onboardingFeePaid: boolean;
  image: string;
  geoLocation: IGeoLocation;
  status: "active" | "inactive";
  online: boolean;
  openingHours?: {
    day: string; // e.g., "Monday"
    open: string; // e.g., "08:00"
    close: string; // e.g., "22:00"
  }[];
  wallet: {
    balance: number;
    currency: string;
  };
  isHq: boolean;
  visible: boolean;
  hasProducts: boolean;
  createdAt: Date;
  updatedAt: Date;
  isDeleted?: boolean;
}

export interface IOutletModel
  extends PaginateModel<IOutlet>, AggregatePaginateModel<IOutlet> {}

const OutletSchema = new Schema<IOutlet>(
  {
    id: { type: String },
    businessId: {
      type: Schema.Types.ObjectId,
      ref: "Business",
      required: true,
    },
    // outletId: {
    //   type: Schema.Types.ObjectId,
    //   ref: "Business",
    //   required: true,
    // },
    name: { type: String, required: true },
    phone: { type: String },
    email: { type: String },
    // managerId: { type: Schema.Types.ObjectId, ref: "Staff" },
    location: {
      lat: { type: Number },
      lng: { type: Number },
      address: { type: String },
      city: { type: String },
      state: { type: String },
      country: { type: String },
      placeId: { type: String },
    },

    totalRating: { type: Number, default: 0 },
    averageRating: { type: Number, default: 0 },

    image: { type: String, default: null },

    geoLocation: {
      type: {
        type: String,
        enum: ["Point"],
        default: "Point",
      },
      coordinates: {
        type: [Number], // [lng, lat]
        default: [0, 0],
      },
    },
    status: {
      type: String,
      enum: ["active", "inactive"],
      default: "active",
    },
    online: { type: Boolean, default: false },
    isHq: Boolean,
    visible: { type: Boolean, default: true },
    openingHours: [
      {
        day: { type: String },
        open: { type: String },
        close: { type: String },
      },
    ],
    wallet: {
      balance: { type: Number, default: 0 },
      currency: { type: String, default: "NGN" },
    },

    onboardingFeePaid: {
      type: Boolean,
      default: false,
    },
    hasProducts: {
      type: Boolean,
      default: false,
    },
    isDeleted: { type: Boolean, default: false },
  },
  { timestamps: true },
);

// Pre-save hook to ensure geoLocation is a valid GeoJSON Point with coordinates
OutletSchema.pre("save", function (next) {
  if (
    this.location &&
    typeof this.location.lat === "number" &&
    typeof this.location.lng === "number"
  ) {
    if (!this.geoLocation || typeof this.geoLocation !== "object") {
      this.geoLocation = {
        type: ["Point"],
        coordinates: [0, 0],
      };
    }
    this.geoLocation.coordinates = [this.location.lng, this.location.lat];
  }
  next();
});

// Pre-update hook to ensure geoLocation is a valid GeoJSON Point with coordinates on update operations
OutletSchema.pre(
  ["findOneAndUpdate", "updateOne", "updateMany"],
  function (next) {
    const update: any = this.getUpdate();
    // Only handle $set updates with location
    const location = update?.$set?.location;
    if (
      location &&
      typeof location.lat === "number" &&
      typeof location.lng === "number"
    ) {
      if (!update.$set) update.$set = {};
      update.$set["geoLocation.type"] = "Point";
      update.$set["geoLocation.coordinates"] = [location.lng, location.lat];
      this.setUpdate(update);
    }
    next();
  },
);

OutletSchema.index({ geoLocation: "2dsphere" });
OutletSchema.plugin(aggregatePaginate);
OutletSchema.plugin(mongoosePaginate);

const Outlet = model<IOutlet, IOutletModel>("Outlet", OutletSchema);
export default Outlet;
