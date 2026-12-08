import { Schema, model, Document, Model, ObjectId } from "mongoose";
import bcrypt from "bcrypt";
import ENV from "../constants/env.constant";
import { CustomError, getTimestamp } from "../utils";
import AuthService from "../services/auth/auth.service";
import { Roles } from "../constants/roles.constant";
import mongoosePaginate from "mongoose-paginate-v2";
import aggregatePaginate from "mongoose-aggregate-paginate-v2";
import { PaginateModel, AggregatePaginateModel } from "mongoose";

export type StaffStatus = "active" | "inactive" | "invited" | "suspended";
export interface IAdmin extends Document {
  _id: ObjectId;
  fullname: string;
  email: string;
  password: string;
  role:
    | "admin"
    | "super-admin"
    | "support:manager"
    | "product:manager"
    | "finance:manager"
    | "operations:manager";
  status: StaffStatus;
  active: boolean;
  lastLogin?: Date;
  tokens: { accessToken: string; refreshToken: string }[];
  fcmToken?: string;
  deactivated: boolean;
  createdAt: Date;
  updatedAt: Date;
  profilePicture?: string;
}

interface IAdminStatics extends Model<IAdmin> {
  login: (params: { email: string; password: string }) => Promise<IAdmin>;
}

const AdminSchema = new Schema<IAdmin, any, any, any, any, IAdminStatics>(
  {
    fullname: { type: String, required: true },
    email: { type: String, required: true, unique: true },
    password: { type: String, required: true, select: false },
    role: {
      type: String,
      enum: [
        "admin",
        "super-admin",
        "support:manager",
        "product:manager",
        "finance:manager",
        "operations:manager",
      ],
      default: "support:manager",
    },
    profilePicture: { type: String },
    status: {
      type: String,
      enum: ["active", "inactive", "invited", "suspended"],
      default: "invited",
    },
    fcmToken: { type: String },
    deactivated: { type: Boolean, default: false },
    lastLogin: { type: Date, default: null },
    tokens: {
      type: [
        {
          accessToken: { type: String },
          refreshToken: { type: String },
        },
      ],
      select: false,
    },
  },
  { timestamps: true },
);

AdminSchema.pre("save", async function (next) {
  const admin = this;
  if (admin.isModified("password")) {
    const salt = await bcrypt.genSalt(parseInt(ENV.BCRYPT_SALT));
    admin.password = await bcrypt.hash(admin.password, salt);
  }
  next();
});

AdminSchema.pre("findOneAndUpdate", async function (next) {
  const update: any = this.getUpdate();
  if (update?.password) {
    const salt = await bcrypt.genSalt(parseInt(ENV.BCRYPT_SALT));
    update.password = await bcrypt.hash(update.password, salt);
  }
  next();
});

AdminSchema.methods.toJSON = function () {
  const userObject = this.toObject();

  delete userObject.password;
  delete userObject.tokens;
  return userObject;
};

AdminSchema.statics.login = async function ({ email, password }) {
  const admin = await Admin.findOne({ email }).select("+password");
  if (!admin) throw new CustomError("Invalid credentials", 401);

  const isMatch = await bcrypt.compare(password, admin.password);
  if (!isMatch) throw new CustomError("Invalid credentials", 401);

  // !admin.lastLogin && admin.status === "invited"
  if (admin.status === "invited") {
    await admin!.updateOne({
      $set: {
        status: "active",
      },
    });
  }

  const tokens = await AuthService.generateAuthToken(admin, Roles.admin);
  admin.lastLogin = new Date();
  await admin.save();

  return {
    ...admin.toJSON(),
    ...tokens,
    isFirstLogin: admin.status === "invited",
  };
};

AdminSchema.plugin(mongoosePaginate);
AdminSchema.plugin(aggregatePaginate);

export interface IAdminModel
  extends
    Model<IAdmin>,
    IAdminStatics,
    PaginateModel<IAdmin>,
    AggregatePaginateModel<IAdmin> {}

const Admin = model<IAdmin, IAdminModel>("Admin", AdminSchema);
export default Admin;
