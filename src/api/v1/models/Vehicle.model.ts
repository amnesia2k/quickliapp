import { ObjectId, Schema, model, Document } from "mongoose";

/**
 * Vehicle interface to define the vehicle properties.
 */
export interface IVehicle extends Document {
  _id: ObjectId;
  id: string;
  driverId: ObjectId; // Reference to Driver
  color: string;
  vehicleModel: string;
  plateNumber: string;
  vehicleType: "truck" | "car" | "tricycle" | "bicycle" | "motorcycle";
  vehiclePicture?: string;
  license?: string;
  primary?: boolean;
  enabled?: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export enum VehicleType {
  truck = "truck",
  car = "car",
  tricycle = "tricycle",
  bicycle = "bicycle",
  motorcycle = "motorcycle",
}

/**
 * The Vehicle schema mimics the vehicle subdocument on the Driver schema,
 * but as a proper collection for independent management if needed.
 * driverId is required to reference the owner Driver.
 */
const VehicleSchema = new Schema<IVehicle>(
  {
    driverId: { type: Schema.Types.ObjectId, ref: "Driver", required: true },
    color: { type: String },
    vehicleModel: { type: String },
    plateNumber: { type: String },
    vehicleType: {
      type: String,
      enum: ["truck", "car", "tricycle", "bicycle", "motorcycle"],
      required: true,
    },
    vehiclePicture: { type: String },
    license: { type: String },
    primary: Boolean,
    enabled: Boolean,
  },
  { timestamps: true },
);

const Vehicle = model<IVehicle>("vehicles", VehicleSchema);

export default Vehicle;
