import { ObjectId, Schema, model, Document, Model } from "mongoose";
import { ILocation } from "./User.model";
import bcrypt from "bcrypt";
import ENV from "../constants/env.constant";
import { CustomError } from "../utils";
import AuthService from "../services/auth/auth.service";
import { Roles } from "../constants/roles.constant";
export interface IVendor extends Document {
  _id: ObjectId;
  id: string;
  fullname: string;
  phone: string;
  email: string;
  password: string;

  phoneVerified: boolean;
  emailVerified: boolean;

  role: "vendor" | "admin" | string;
  online: boolean;
  location?: ILocation;
  profilePicture?: string;
  deactivated: boolean;

  fcmToken?: string;
  tokens: { accessToken: string; refreshToken: string }[];

  googleId?: string;
  appleId?: string;
  provider: "phone" | "email" | "google" | "apple";
  socialLogin: boolean;
  referredByCode: string;
  referredAt: Date;
  referralApplied: boolean;

  createdAt: Date;
  updatedAt: Date;
}

interface IVendorStatics extends Model<IVendor> {
  login: (params: { password: string; [key: string]: any }) => Promise<IVendor>;
}

const VendorSchema = new Schema<IVendor, any, any, any, any, IVendorStatics>(
  {
    id: { type: String },
    fullname: { type: String },
    phone: { type: String },
    email: { type: String },
    password: { type: String },

    phoneVerified: { type: Boolean, default: false },
    emailVerified: { type: Boolean, default: false },

    role: { type: String, enum: ["owner", "vendor"], default: "owner" },
    online: { type: Boolean, default: false },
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
    },
    profilePicture: { type: String },
    deactivated: { type: Boolean, default: false },
    fcmToken: { type: String },
    tokens: [
      {
        accessToken: { type: String },
        refreshToken: { type: String },
      },
    ],
    googleId: { type: String },
    appleId: { type: String },
    provider: { type: String, enum: ["phone", "email", "google", "apple"] },
    socialLogin: { type: Boolean, default: false },
    referredByCode: { type: String },
    referredAt: { type: Date },
    referralApplied: { type: Boolean, default: false },
  },
  { timestamps: true },
);

VendorSchema.methods.toJSON = function () {
  const user = this;
  const userObject = user.toObject();

  delete userObject.password;
  delete userObject.tokens;
  return userObject;
};

VendorSchema.statics.login = async function (data) {
  const { password, ...query } = data;
  const user = await Vendor.findOne(query);

  if (!user) {
    throw new CustomError("Invalid Login credentials.", 406);
  }

  const isMatch = await bcrypt.compare(password, user.password);
  if (!isMatch) {
    throw new CustomError("Invalid Login credentials.", 406);
  }

  if (user.deactivated) {
    throw new CustomError(
      "Your account has been deactivated!, Contact Support for more detail",
      403,
    );
  }

  const tokens = await AuthService.generateAuthToken(user, Roles.vendor);
  const userData = { ...user?.toJSON(), ...tokens };

  return userData;
};

VendorSchema.pre("save", async function (next) {
  const user = this;

  if (user.isModified("password")) {
    const salt = await bcrypt.genSalt(parseInt(ENV.BCRYPT_SALT));
    user.password = await bcrypt.hash(user.password, salt);
  }

  next();
});

// note, when updating passwords dont use $set
VendorSchema.pre("findOneAndUpdate", async function (next) {
  const doc: any = this;
  const user: any = doc._update;
  const previousUser: any = await doc.model.findOne(this.getQuery());

  // if (user?.password !== previousUser?.password) {
  //   throw new CustomError(
  //     "Password cannot be changed to the one you have used before.",
  //     400,
  //   );
  // }

  // console.log(user?.password !== previousUser?.password, { update: user });

  // Hash the plain text password before saving
  if (user?.password) {
    const salt = await bcrypt.genSalt(parseInt(ENV.BCRYPT_SALT));
    user.password = await bcrypt.hash(user.password, salt);

    // user.password = await bcrypt.hash(user.password, ENV.BCRYPT_SALT);
  }

  next();
});

// Delete collections when user is removed
// userSchema.pre("remove", async function (next) {
//   const user: any = this;

//   // await Model.deleteMany({ userId: user._id })
//   // add the remaining collections to be deleted when a user is removed!

//   next();
// });

const Vendor = model("Vendor", VendorSchema);
export default Vendor;
