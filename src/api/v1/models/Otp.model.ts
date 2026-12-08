/* eslint-disable @typescript-eslint/ban-types */
import mongoose, { Document, Schema } from "mongoose";
import { generateOTP } from "../utils";

export interface IOtp extends Document {
  code: string;
  phone?: string;
  email?: string;
  token: string;
  role: string;
  method?: string;
  channel?: string;
  retrys: number;

  createdAt: Date;
  updatedAt: Date;
}

const otpSchema = new Schema<IOtp>(
  {
    code: {
      type: String,
      required: true,
    },
    phone: String,
    email: String,
    token: String,
    role: String,

    method: {
      type: String,
      // enum: ["phone", "email"],
    },
    channel: {
      type: String,
      // enum: ["wa", "sms"],
    },
    retrys: {
      type: Number,
      default: 0,
    },
  },
  {
    timestamps: true,
  },
);

const Otp = mongoose.model("otps", otpSchema);

export default Otp;
