import {
  ObjectId,
  Schema,
  model,
  Document,
  Model,
  PaginateModel,
} from "mongoose";
import { ILocation } from "./User.model";
import bcrypt from "bcrypt";
import ENV from "../constants/env.constant";
import {
  CustomError,
  generateReferralCode,
  round,
  toFixedTrunc,
} from "../utils";
import AuthService from "../services/auth/auth.service";
import { Roles } from "../constants/roles.constant";
import mongoosePaginate from "mongoose-paginate-v2";
import aggregatePaginate from "mongoose-aggregate-paginate-v2";
import { AggregatePaginateModel } from "mongoose";
import Vehicle from "./Vehicle.model";
import { ILevel } from "../types/shared";

export interface IDriver extends Document {
  _id: ObjectId;
  id: string;
  fullname: string;
  phone: string;
  email: string;
  password: string;

  phoneVerified: boolean;
  emailVerified: boolean;
  lastLogin?: Date;
  // role: "driver" | "admin" | string;
  online: boolean;
  location?: ILocation;
  lastKnownLocation?: ILocation;
  profilePicture?: string;
  deactivated: boolean;

  fcmToken?: string;
  tokens: { accessToken: string; refreshToken: string }[];

  vehicleType: "truck" | "car" | "tricycle" | "motorcycle";
  driverType: "walker" | "rider";

  totalRating: number;
  averageRating: number;

  kycStatus:
    | "unverified"
    | "pending"
    | "requested"
    | "review"
    | "verified"
    | "rejected";
  sessionId: string;
  sessionToken: string;
  documentsUploaded: boolean; // optional
  selfieUploaded: boolean; //optional
  identityVerification: {
    // optional
    governmentIdUrl: string;
    kycDataPageURl: string;
    nin: string;
    bvn: string;
    ninVerified: boolean;
    bvnVerified: boolean;
  };
  notificationPreferences?: {
    newOrderAlert: boolean;
    payoutUpdates: boolean;
    accountDocumentStatus: boolean;
    customerFeedbackNotifications: boolean;
  };
  bankAccounts?: {
    accountName: string;
    accountNumber: string;
    bankName: string;
    bankCode?: string;
    isVerified: boolean;
  }[];
  wallet: {
    balance: number;
    currency: string;
  };
  isFullyVerified?: boolean;
  currentVehicle: Vehicle;
  nipostPermitUrl?: string;
  documents: Documents;
  role: string;
  kycProvider: string;
  onCall: boolean;
  // vehicles: Vehicle[];
  country: string;

  level: ILevel;
  points: number;
  referralCode: string;
  referredByCode: string;
  referralApplied: boolean;
  referredAt: Date;

  createdAt: Date;
  updatedAt: Date;
}

export interface Documents {
  license: string;
}

export interface Vehicle {
  color: string;
  vehicleModel: string;
  plateNumber: string;
  vehicleType: "truck" | "car" | "tricycle" | "bicycle" | "motorcycle";
  vehiclePicture: string;
  license?: string;
}

export enum VehicleType {
  // truck = "truck",
  // car = "car",
  tricycle = "tricycle",
  bicycle = "bicycle",
  motorcycle = "motorcycle",
}

interface IDriverStatics extends Model<IDriver> {
  login: (params: {
    password: string;
    [key: string]: any;
  }) => Promise<
    Partial<IDriver> & { accessToken: string; refreshToken: string }
  >;
}

const DriverSchema = new Schema<IDriver, any, any, any, any, IDriverStatics>(
  {
    fullname: { type: String, required: true },
    phone: { type: String, required: true },
    email: { type: String, required: true },
    password: { type: String, required: true },
    lastLogin: { type: Date, default: null },
    phoneVerified: { type: Boolean, default: false },
    emailVerified: { type: Boolean, default: false },

    online: { type: Boolean, default: false },
    location: {
      lat: { type: Number },
      lng: { type: Number },
      address: { type: String },
      city: { type: String },
      state: { type: String },
      country: { type: String },
    },

    lastKnownLocation: {
      lat: { type: Number },
      lng: { type: Number },
      address: { type: String },
      city: { type: String },
      state: { type: String },
      country: { type: String },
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

    driverType: {
      type: String,
      enum: ["walker", "rider"],
      default: "rider",
      required: true,
    },

    kycStatus: {
      type: String,
      enum: [
        "unverified",
        "pending",
        "requested",
        "review",
        "verified",
        "rejected",
      ],
      default: "unverified",
    },

    totalRating: { type: Number, default: 0 },
    averageRating: { type: Number, default: 0 },

    sessionId: { type: String, default: null },
    sessionToken: { type: String, default: null },
    kycProvider: { type: String, default: null },
    documentsUploaded: { type: Boolean, default: false },
    selfieUploaded: { type: Boolean, default: false },

    identityVerification: {
      governmentIdUrl: String,
      kycDataPageURl: String,

      nin: { type: String },
      bvn: { type: String },
      ninVerified: { type: Boolean, default: false },
      bvnVerified: { type: Boolean, default: false },
    },

    notificationPreferences: {
      newOrderAlert: { type: Boolean, default: true },
      payoutUpdates: { type: Boolean, default: true },
      accountDocumentStatus: { type: Boolean, default: true },
      customerFeedbackNotifications: { type: Boolean, default: true },
    },

    bankAccounts: [
      {
        accountName: { type: String },
        accountNumber: { type: String },
        bankName: { type: String },
        bankCode: { type: String },
        isVerified: { type: Boolean, default: false },
      },
    ],
    wallet: {
      balance: {
        type: Number,
        default: 0,
        get: (b: number) => toFixedTrunc(b, 0),
      },
      currency: { type: String, default: "NGN" },
    },

    isFullyVerified: { type: Boolean, default: false },

    nipostPermitUrl: String,

    // documents: {},

    // vehicles: [
    //   {
    //     color: { type: String },
    //     model: { type: String },
    //     plateNumber: { type: String },
    //     vehicleType: {
    //       type: String,
    //       enum: ["truck", "car", "tricycle", "motorcycle"],
    //       required: true,
    //     },
    //     vehiclePicture: { type: String },
    //     license: { type: String },
    //   },
    // ],

    points: {
      type: Number,
      default: 0,
    },
    onCall: {
      type: Boolean,
      default: false,
    },
    role: String,
    country: String,

    level: {
      type: String,
      default: "starter",
      enum: ["starter", "influencer", "ambassador", "champion", "legend"],
    },

    referralCode: {
      type: String,
      // unique: true,
      // sparse: true,
      // default: () => generateReferralCode(),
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
  {
    id: true,
    timestamps: true,
    toJSON: { virtuals: true, getters: true },
    toObject: { virtuals: true, getters: true },
  },
);

DriverSchema.virtual("currentVehicle", {
  ref: "vehicles",
  localField: "_id",
  foreignField: "driverId",
  justOne: true,
});

// DriverSchema.virtual("currentVehicle").get(async function (this) {
//   return await Vehicle.findOne({ driverId: this._id });
// });

// Define the KycAction enum
export enum KycActionEnum {
  START_VERIFICATION = "START_VERIFICATION",
  VERIFICATION_PENDING = "VERIFICATION_PENDING",
  ONBOARD_VEHICLE = "ONBOARD_VEHICLE",
  REJECTED = "REJECTED",
  VERIFIED = "VERIFIED",
}

DriverSchema.virtual("kycAction").get(function (this: any) {
  // If account is verified
  if (this.isVerified) {
    return KycActionEnum.VERIFIED;
  }

  // If not verified and no document/selfie uploaded
  if (
    this.kycStatus === "unverified" &&
    this.documentsUploaded === false //|| this.selfieUploaded === false
  ) {
    return KycActionEnum.START_VERIFICATION;
  }

  if (
    this.kycStatus === "requested" &&
    this.documentsUploaded === false //|| this.selfieUploaded === false
  ) {
    return KycActionEnum.START_VERIFICATION;
  }

  if (
    this.driverType === "rider" &&
    !this.currentVehicle &&
    this.documentsUploaded === true &&
    // this.selfieUploaded === true &&
    ["requested", "verified", "review"].includes(this.kycStatus)
  ) {
    return KycActionEnum.ONBOARD_VEHICLE;
  }

  // If verification requested (pending)
  if (this.kycStatus === "requested") {
    return KycActionEnum.VERIFICATION_PENDING;
  }

  if (this.kycStatus === "review") {
    return KycActionEnum.VERIFICATION_PENDING;
  }

  // If rejected
  if (this.kycStatus === "rejected") {
    return KycActionEnum.REJECTED;
  }

  // If verification requested (pending)
  if (!this.isFullyVerified) {
    return KycActionEnum.VERIFICATION_PENDING;
  }

  // Fallback, just return current kycStatus for debugging if not matching criteria
  return this.kycStatus.toUpperCase();
});

DriverSchema.virtual("isVerified").get(function (this) {
  // Handles both rider/walker verification state checks
  if (
    this.kycStatus === "verified" &&
    this.isFullyVerified &&
    ((this.driverType === "rider" && !!this.currentVehicle) ||
      this.driverType === "walker")
  ) {
    return true;
  }
  return false;
});

DriverSchema.methods.toJSON = function () {
  const driver = this;
  const driverObject = driver.toObject();

  delete driverObject.password;
  delete driverObject.tokens;
  return driverObject;
};

DriverSchema.statics.login = async function (data) {
  const { password, ...query } = data;
  const driver = await Driver.findOne(query);

  if (!driver) {
    throw new CustomError("Invalid Login credentials.", 406);
  }

  await driver.populate("currentVehicle");

  if (driver && !driver?.referralCode) {
    const referralCode = generateReferralCode();
    driver.referralCode = referralCode;
    await driver.save();
  }

  const isMatch = await bcrypt.compare(password, driver.password);
  if (!isMatch) {
    throw new CustomError("Invalid Login credentials.", 406);
  }

  if (driver.deactivated) {
    throw new CustomError(
      "Your account has been deactivated!, Contact Support for more detail",
      403,
    );
  }

  const tokens = await AuthService.generateAuthToken(driver, Roles.driver);
  const driverData = { ...driver?.toJSON(), ...tokens };

  return driverData as any;
};

DriverSchema.pre("save", async function (next) {
  const driver: any = this;

  if (driver.isModified("password")) {
    const salt = await bcrypt.genSalt(parseInt(ENV.BCRYPT_SALT));
    driver.password = await bcrypt.hash(driver.password, salt);
  }

  next();
});

// note, when updating passwords dont use $set
DriverSchema.pre("findOneAndUpdate", async function (next) {
  const doc: any = this;
  const driver: any = doc._update;
  // const previousDriver: any = await doc.model.findOne(this.getQuery());

  // Hash the plain text password before saving
  if (driver?.password) {
    const salt = await bcrypt.genSalt(parseInt(ENV.BCRYPT_SALT));
    driver.password = await bcrypt.hash(driver.password, salt);
  }

  next();
});

// Delete collections when driver is removed
// DriverSchema.pre("remove", async function (next) {
//   const driver: any = this;

//   // await Model.deleteMany({ driverId: driver._id })
//   // add the remaining collections to be deleted when a driver is removed!

//   next();
// });

DriverSchema.plugin(aggregatePaginate);
DriverSchema.plugin(mongoosePaginate);

export interface IDriverModel
  extends PaginateModel<IDriver>, AggregatePaginateModel<IDriver> {}

const Driver = model<IDriver, IDriverStatics>("Driver", DriverSchema);
export default Driver;
