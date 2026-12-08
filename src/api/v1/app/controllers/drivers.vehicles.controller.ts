import { Request, Response } from "express";
import respond from "../../utils/respond";
import vehicleService from "../../services/drivers/drivers.vehicles.service";

/**
 * Create a new vehicle for a driver
 */
export const createVehicle = async (req: Request, res: Response) => {
  const vehicle = await vehicleService.createVehicle({
    ...req.body,
    driverId: req.user._id,
  });
  respond(res, 201, "Vehicle created successfully", vehicle);
};

/**
 * Get all vehicles for the authenticated driver
 */
export const getMyVehicles = async (req: Request, res: Response) => {
  const vehicles = await vehicleService.getVehiclesByDriver(req.user._id);
  respond(res, 200, "Vehicles fetched", vehicles);
};

/**
 * Get a single vehicle by its id
 */
export const getVehicleById = async (req: Request, res: Response) => {
  const vehicle = await vehicleService.getVehicleById(req.params.vehicleId);
  respond(res, 200, "Vehicle fetched", vehicle);
};

/**
 * Get a vehicle by plate number (for authorized driver)
 */
export const getVehicleByPlateNumber = async (req: Request, res: Response) => {
  const vehicle = await vehicleService.getVehicleByPlateNumber(
    req.params.plateNumber,
    req.user._id,
  );
  respond(res, 200, "Vehicle fetched", vehicle);
};

/**
 * Update a vehicle by its id (owned by driver)
 */
export const updateVehicle = async (req: Request, res: Response) => {
  const vehicle = await vehicleService.updateVehicle(
    req.params.vehicleId,
    req.body,
  );
  respond(res, 200, "Vehicle updated successfully", vehicle);
};

/**
 * Delete a vehicle by its id (owned by driver)
 */
export const deleteVehicle = async (req: Request, res: Response) => {
  const result = await vehicleService.deleteVehicle(req.params.vehicleId);
  respond(res, 200, result.message);
};

/**
 * Set a vehicle as the primary vehicle (owned by driver)
 */
export const setPrimaryVehicle = async (req: Request, res: Response) => {
  const vehicle = await vehicleService.setPrimaryVehicle(req.params.vehicleId);
  respond(res, 200, "Primary vehicle updated", vehicle);
};
