import { Router } from "express";
import {
  createVehicle,
  getMyVehicles,
  getVehicleById,
  getVehicleByPlateNumber,
  updateVehicle,
  deleteVehicle,
  setPrimaryVehicle,
} from "../controllers/drivers.vehicles.controller";
import {
  validateCreateVehicle,
  validateUpdateVehicle,
  validateVehicleIdParam,
  validateVehiclePlateParam,
  validateSetPrimaryVehicle,
} from "../../utils/validators/driver.vehicles.validator";

const router = Router();

// Get all vehicles for the authenticated driver
router.get("/", getMyVehicles);

// Get a single vehicle by its id
router.get("/:vehicleId", validateVehicleIdParam, getVehicleById);

// Get a vehicle by plate number (for authorized driver)
router.get(
  "/plate/:plateNumber",
  validateVehiclePlateParam,
  getVehicleByPlateNumber,
);

// Create a new vehicle for a driver
router.post("/", validateCreateVehicle, createVehicle);

// Update a vehicle by its id (owned by driver)
router.put("/:vehicleId", validateUpdateVehicle, updateVehicle);

// Delete a vehicle by its id (owned by driver)
router.delete("/:vehicleId", validateVehicleIdParam, deleteVehicle);

// Set a vehicle as the primary vehicle (owned by driver)
router.patch(
  "/:vehicleId/set-primary",
  validateSetPrimaryVehicle,
  setPrimaryVehicle,
);

export default router;
