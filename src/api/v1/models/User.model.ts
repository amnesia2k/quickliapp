import mongoose, { Document, ObjectId, PaginateModel, Schema } from "mongoose";
import { ILocation } from "@/api/v1/utils/types/location.type";
export { ILocation } from "@/api/v1/utils/types/location.type";
import aggregatePaginate from "mongoose-aggregate-paginate-v2";
import mongoosePaginate from "mongoose-paginate-v2";
import { AggregatePaginateModel } from "mongoose";
import { ILevel } from "../types/shared";

export interface IUser extends Document {
  _id: ObjectId;
  id: string;
  userId: string;
  fullname: string;
  email: string;
  password: string;
  phone: string;
  wallet: {
    balance: number;
    currency: string;
  };
  earnings: {
    balance: number;
    currency: string;
  };
  phoneVerified: boolean;
  emailVerified: boolean;
  // language: string;
  role: string;
  online: boolean;
  location: ILocation;
  fcmToken: string;
  profilePicture: string;
  deactivated: boolean;
  tokens: { accessToken: string; refreshToken: string }[];
  // [key: string]: any;
  country: string;
  googleId?: string;
  appleId?: string;
  provider: "phone" | "email" | "google" | "apple";
  socialLogin: boolean;

  onCall: boolean;
  influencerMode: boolean;
  level: ILevel;
  points: number;
  referralCode: string;
  referredByCode: string;
  referralApplied: boolean;
  referredAt: Date;

  createdAt?: Date;
  updatedAt?: Date;
  lastLogin?: Date | null;
}

const userSchema = new Schema<IUser>(
  {
    userId: String,
    fullname: {
      type: String,
    },
    email: {
      type: String,
      unique: true,
      sparse: true,
    },
    phone: {
      type: String,
      unique: true,
      sparse: true, // Allows multiple docs with null or missing phone, but enforces unique when present.
    },
    password: {
      type: String,
    },
    phoneVerified: Boolean,
    emailVerified: Boolean,
    fcmToken: {
      type: String,
    },
    role: {
      type: String,
      enum: ["customer", "business", "rider", "admin"],
      default: "customer",
    },
    wallet: {
      balance: {
        type: Number,
        default: 0,
      },
      currency: {
        type: String,
        default: "NGN",
      },
    },
    earnings: {
      balance: {
        type: Number,
        default: 0,
      },
      currency: {
        type: String,
        default: "NGN",
      },
    },
    // language: String,

    onCall: {
      type: Boolean,
      default: false,
    },

    online: {
      type: Boolean,
      default: false,
    },
    location: {
      lat: {
        type: Number,
      },
      lng: {
        type: Number,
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
    country: {
      type: String,
    },
    profilePicture: { type: String, default: null },
    points: {
      type: Number,
      default: 0,
    },
    deactivated: {
      type: Boolean,
      default: false,
    },
    tokens: [
      {
        accessToken: String,
        refreshToken: String,
        // createdAt: {
        //   type: Date,
        //   default: () => new Date(),
        // },
      },
    ],
    influencerMode: {
      type: Boolean,
      default: false,
    },
    level: {
      type: String,
      default: "starter",
      enum: ["starter", "influencer", "ambassador", "champion", "legend"],
    },
    referralCode: {
      type: String,
      // unique: true,
      // sparse: true,
      // default: generateReferralCode,
    },
    referredByCode: {
      type: String,
    },
    referralApplied: {
      type: Boolean,
      default: false,
    },
    referredAt: Date,
  },
  { timestamps: true },
);

userSchema.methods.toJSON = function () {
  // eslint-disable-next-line @typescript-eslint/no-this-alias
  const user = this;
  const userObject = user.toObject();

  delete userObject.password;
  delete userObject.tokens;

  return userObject;
};

userSchema.plugin(mongoosePaginate);
userSchema.plugin(aggregatePaginate);

export interface IUserModel
  extends PaginateModel<IUser>, AggregatePaginateModel<IUser> {}

const User = mongoose.model<IUser, IUserModel>("users", userSchema);
export default User;
