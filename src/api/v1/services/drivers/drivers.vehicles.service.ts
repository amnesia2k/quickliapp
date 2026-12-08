import Vehicle, { IVehicle, VehicleType } from "../../models/Vehicle.model";
import { CustomError } from "../../utils";
import { ObjectId } from "mongoose";

class VehicleService {
  /**
   * Create a new vehicle and assign to a driver.
   * @param payload IVehicle data (can be partial, required: driverId(+), color, vehicleModel, plateNumber, vehicleType)
   */
  async createVehicle(payload: {
    driverId: ObjectId | string;
    color: string;
    vehicleModel: string;
    plateNumber: string;
    vehicleType: "truck" | "car" | "tricycle" | "bicycle" | "motorcycle";
    vehiclePicture?: string;
    license?: string;
    primary?: boolean;
    enabled?: boolean;
  }) {
    // Check uniqueness of plate number
    // const exists = await Vehicle.findOne({
    //   plateNumber: payload.plateNumber,
    // });
    // if (exists) {
    //   throw new CustomError(
    //     "Vehicle with this plate number already exists",
    //     409
    //   );
    // }

    // If marking as primary, unset any existing primary for this driver
    if (payload.primary) {
      await Vehicle.updateMany(
        { driverId: payload.driverId, primary: true },
        { $set: { primary: false } },
      );
    }

    const newVehicle = await Vehicle.create(payload);
    return newVehicle;
  }

  /**
   * Get all vehicles for a driver.
   * @param driverId Driver ID (ObjectId or string)
   */
  async getVehiclesByDriver(driverId: ObjectId | string) {
    return Vehicle.find({ driverId });
  }

  /**
   * Get a single vehicle by _id.
   */
  async getVehicleById(vehicleId: string) {
    const vehicle = await Vehicle.findById(vehicleId);
    if (!vehicle) throw new CustomError("Vehicle not found", 404);
    return vehicle;
  }

  /**
   * Get a vehicle by plate number (optionally filtered by driverId).
   */
  async getVehicleByPlateNumber(
    plateNumber: string,
    driverId?: ObjectId | string,
  ) {
    const query: any = {
      plateNumber,
    };
    if (driverId) query.driverId = driverId;
    const vehicle = await Vehicle.findOne(query);
    if (!vehicle) throw new CustomError("Vehicle not found", 404);
    return vehicle;
  }

  /**
   * Update vehicle by its id.
   */
  async updateVehicle(
    vehicleId: string,
    updates: Partial<{
      color: string;
      vehicleModel: string;
      plateNumber: string;
      vehicleType: "truck" | "car" | "tricycle" | "bicycle" | "motorcycle";
      vehiclePicture: string;
      license: string;
      primary: boolean;
      enabled: boolean;
    }>,
  ) {
    // If primary is being updated to true, unset any other primary for this driver
    let setPrimaryFor: ObjectId | undefined;
    if (updates.primary === true) {
      const vehicle = await Vehicle.findById(vehicleId);
      if (vehicle) setPrimaryFor = vehicle.driverId;
    }

    if (setPrimaryFor) {
      await Vehicle.updateMany(
        { driverId: setPrimaryFor, primary: true, _id: { $ne: vehicleId } },
        { $set: { primary: false } },
      );
    }

    // // Prevent duplicate plate number globally
    // if (updates.plateNumber) {
    //   const existing = await Vehicle.findOne({
    //     plateNumber: updates.plateNumber,
    //     _id: { $ne: vehicleId },
    //   });
    //   if (existing) {
    //     throw new CustomError(
    //       "Another vehicle with this plate number already exists",
    //       409,
    //     );
    //   }
    // }

    const updated = await Vehicle.findByIdAndUpdate(vehicleId, updates, {
      new: true,
    });
    if (!updated) throw new CustomError("Vehicle not found", 404);
    return updated;
  }

  /**
   * Delete a vehicle by its id.
   */
  async deleteVehicle(vehicleId: string) {
    const deleted = await Vehicle.findByIdAndDelete(vehicleId);
    if (!deleted) throw new CustomError("Vehicle not found", 404);
    return { message: "Vehicle deleted successfully." };
  }

  /**
   * Set a specific vehicle as primary for its driver.
   * Unsets any other vehicle for this driver as primary.
   */
  async setPrimaryVehicle(vehicleId: string) {
    const vehicle = await Vehicle.findById(vehicleId);
    if (!vehicle) throw new CustomError("Vehicle not found", 404);

    await Vehicle.updateMany(
      { driverId: vehicle.driverId, primary: true },
      { $set: { primary: false } },
    );

    vehicle.primary = true;
    await vehicle.save();

    return vehicle;
  }
}

const vehicleService = new VehicleService();
export default vehicleService;
