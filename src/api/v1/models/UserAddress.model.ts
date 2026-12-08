import mongoose, { Document, Schema, ObjectId } from "mongoose";

export interface IUserAddress extends Document {
  userId: ObjectId; // Reference to User
  lat: number;
  lng: number;
  address: string; // Full formatted address
  city: string;
  state?: string;
  country: string;
  label?: string; // e.g., "Home", "Work"
  isDefault?: boolean; // Marks the preferred address
  placeId?: string;
  createdAt: Date;
  updatedAt: Date;
}

const UserAddressSchema = new Schema<IUserAddress>(
  {
    userId: { type: Schema.Types.ObjectId, ref: "User", required: true },
    lat: { type: Number, required: true },
    lng: { type: Number, required: true },
    address: { type: String, required: true },
    city: { type: String, required: true },
    state: { type: String, required: true },
    country: { type: String, required: true },
    label: { type: String },
    placeId: { type: String },
    isDefault: { type: Boolean, default: false },
  },
  {
    timestamps: true,
  },
);

const UserAddress = mongoose.model<IUserAddress>(
  "UserAddress",
  UserAddressSchema,
);

export default UserAddress;
