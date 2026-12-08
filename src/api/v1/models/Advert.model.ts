import {
  AggregatePaginateModel,
  Document,
  ObjectId,
  PaginateModel,
  Schema,
  model,
} from "mongoose";
import mongoosePaginate from "mongoose-paginate-v2";
import aggregatePaginate from "mongoose-aggregate-paginate-v2";

export enum AdvertType {
  QUICKLI_POPOUT = "quickli_popout",
  NORMAL = "normal",
}

export enum ActionType {
  OPEN_OUTLET = "open_outlet",
  READ_ONLY = "read_only",
}

export interface IAdvert extends Document {
  _id: ObjectId;
  advertType: AdvertType;
  imageUrl: string;
  actionType?: ActionType;
  title: string;
  active: boolean;
  startDate?: Date;
  endDate?: Date;
  isGlobal: boolean;
  businessId?: ObjectId;
  outletId?: ObjectId;
  geoLocation?: {
    type: "Point";
    coordinates: [number, number];
  };
  radius?: number;
  createdAt: Date;
  updatedAt: Date;
}

export interface IAdvertModel
  extends PaginateModel<IAdvert>, AggregatePaginateModel<IAdvert> {}

const AdvertSchema = new Schema<IAdvert>(
  {
    advertType: {
      type: String,
      required: true,
      enum: Object.values(AdvertType),
      trim: true,
    },

    imageUrl: { type: String, required: true },

    actionType: {
      type: String,
      enum: Object.values(ActionType),
      default: ActionType.READ_ONLY,
    },

    title: { type: String, default: "" },

    active: { type: Boolean, default: true },

    startDate: { type: Date },
    endDate: { type: Date },

    isGlobal: { type: Boolean, default: false },

    businessId: {
      type: Schema.Types.ObjectId,
      ref: "Business",
    },

    outletId: {
      type: Schema.Types.ObjectId,
      ref: "Outlet",
    },

    geoLocation: {
      type: {
        type: String,
        enum: ["Point"],
        default: undefined,
      },
      coordinates: {
        type: [Number],
        default: undefined,
      },
    },

    radius: { type: Number, default: 4800 }, // ~3 miles (4.8km)
  },
  {
    timestamps: true,
    toJSON: { virtuals: true },
    toObject: { virtuals: true },
  },
);

AdvertSchema.pre("save", function (next) {
  if (this.isGlobal) {
    this.geoLocation = undefined;
    this.radius = undefined;
  }
  next();
});

AdvertSchema.index({ geoLocation: "2dsphere" });
AdvertSchema.plugin(aggregatePaginate);
AdvertSchema.plugin(mongoosePaginate);

const Advert = model<IAdvert, IAdvertModel>("Advert", AdvertSchema);
export default Advert;
