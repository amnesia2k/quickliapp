import { ObjectId, Schema, model, Document, Model } from "mongoose";
import bcrypt from "bcrypt";
import ENV from "../constants/env.constant";
import { CustomError, getTimestamp } from "../utils";
import AuthService from "../services/auth/auth.service";
import { Roles } from "../constants/roles.constant";

export type StaffRole = "manager" | "admin" | "support";
export type StaffStatus = "active" | "inactive" | "invited" | "suspended";

export interface IStaff extends Document {
  _id: ObjectId;
  id: string;
  businessId: ObjectId;
  outletId: ObjectId;
  fullName: string;
  email: string;
  phone: string;
  password: string;
  role: StaffRole;
  status: StaffStatus;
  invitedBy?: ObjectId;
  lastLogin?: Date;
  profilePicture?: string;
  fcmToken?: string;
  tokens: { accessToken: string; refreshToken: string }[];
  notificationPreferences?: {
    orderUpdates: { app: boolean; sms: boolean; email: boolean };
    reviewAlerts: { app: boolean; sms: boolean; email: boolean };
    payoutUpdates: { app: boolean; sms: boolean; email: boolean };
    promotionsAndAnnouncement: { app: boolean; sms: boolean; email: boolean };
  };
  createdAt: Date;
  updatedAt: Date;
}

interface IStaffStatics extends Model<IStaff> {
  login: (params: { password: string; [key: string]: any }) => Promise<IStaff>;
}

const StaffSchema = new Schema<IStaff, any, any, any, any, IStaffStatics>(
  {
    id: { type: String },
    businessId: {
      type: Schema.Types.ObjectId,
      ref: "Business",
      required: true,
    },
    outletId: {
      type: Schema.Types.ObjectId,
      ref: "Staff",
    },
    fullName: { type: String, required: true },
    email: { type: String, required: true },
    phone: { type: String },
    password: { type: String },
    role: {
      type: String,
      enum: ["manager", "support"],
      default: "support",
    },
    status: {
      type: String,
      enum: ["active", "inactive", "invited", "suspended"],
      default: "invited",
    },
    invitedBy: { type: Schema.Types.ObjectId, ref: "Vendor" },
    lastLogin: { type: Date, default: null },
    profilePicture: { type: String },
    fcmToken: { type: String },
    tokens: [
      {
        accessToken: { type: String },
        refreshToken: { type: String },
      },
    ],
    notificationPreferences: {
      orderUpdates: {
        app: { type: Boolean, default: true },
        sms: { type: Boolean, default: true },
        email: { type: Boolean, default: true },
      },
      reviewAlerts: {
        app: { type: Boolean, default: true },
        sms: { type: Boolean, default: true },
        email: { type: Boolean, default: true },
      },
      payoutUpdates: {
        app: { type: Boolean, default: true },
        sms: { type: Boolean, default: true },
        email: { type: Boolean, default: true },
      },
      promotionsAndAnnouncement: {
        app: { type: Boolean, default: true },
        sms: { type: Boolean, default: true },
        email: { type: Boolean, default: true },
      },
    },
  },
  { timestamps: true },
);

StaffSchema.methods.toJSON = function () {
  const staff = this;
  const staffObject = staff.toObject();

  delete staffObject.password;
  delete staffObject.tokens;
  return staffObject;
};

StaffSchema.statics.login = async function (data) {
  const { password, ...query } = data;
  const staff = await Staff.findOne(query);

  if (!staff) {
    throw new CustomError("Invalid Login credentials.", 406);
  }

  const isMatch = await bcrypt.compare(password, staff.password);
  if (!isMatch) {
    throw new CustomError("Invalid Login credentials.", 406);
  }

  if (staff.status === "inactive") {
    throw new CustomError(
      "Your account has been deactivated!, Contact Support for more detail",
      403,
    );
  }

  const tokens = await AuthService.generateAuthToken(staff, Roles.staff);
  if (!staff.lastLogin && staff.status === "inactive") {
    staff.status = "active";
  }
  staff.lastLogin = getTimestamp();
  staff.save();
  const staffData = { ...staff?.toJSON(), ...tokens };

  return staffData;
};

StaffSchema.pre("save", async function (next) {
  const staff = this;

  if (staff.isModified("password")) {
    const salt = await bcrypt.genSalt(parseInt(ENV.BCRYPT_SALT));
    staff.password = await bcrypt.hash(staff.password, salt);
  }

  next();
});

StaffSchema.pre("findOneAndUpdate", async function (next) {
  const doc: any = this;
  const staff: any = doc._update;

  if (staff?.password) {
    const salt = await bcrypt.genSalt(parseInt(ENV.BCRYPT_SALT));
    staff.password = await bcrypt.hash(staff.password, salt);
  }

  next();
});

const Staff = model("Staff", StaffSchema);
export default Staff;
