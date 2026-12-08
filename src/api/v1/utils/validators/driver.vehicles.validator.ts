import { body, param } from "express-validator";
import { checkErrors } from ".";
// import Vehicle from "../../models/Vehicle.model"; // for custom checks if needed

// --- Driver Vehicle Validators for routes/controllers/services ---

/**
 * Validation for creating a new vehicle (POST /api/driver/vehicles)
 * Used in: createVehicle
 */
export const validateCreateVehicle = [
  body("color")
    .optional()
    // .exists({ checkNull: true, checkFalsy: true })
    // .withMessage("Vehicle color is required")
    .isString()
    .withMessage("Vehicle color must be a string"),
  body("vehicleModel")
    .optional()
    .isString()
    .withMessage("Vehicle model must be a string"),
  body("plateNumber")
    .optional()
    .isString()
    .withMessage("Plate number must be a string"),
  body("vehicleType")
    .optional()
    // .exists({ checkNull: true, checkFalsy: true })
    // .withMessage("Vehicle type is required")
    .isIn(["truck", "car", "tricycle", "bicycle", "motorcycle"])
    .withMessage("Invalid vehicle type"),
  body("vehiclePicture")
    .exists({ checkNull: true, checkFalsy: true })
    .isString()
    .withMessage("vehiclePicture must be a string"),
  body("license")
    .exists({ checkNull: true, checkFalsy: true })
    .isString()
    .withMessage("license must be a string"),
  body("primary")
    .optional()
    .isBoolean()
    .withMessage("Primary must be a boolean"),
  body("enabled")
    .optional()
    .isBoolean()
    .withMessage("Enabled must be a boolean"),
  checkErrors,
];

/**
 * Validation for updating a vehicle (PUT /api/driver/vehicles/:vehicleId)
 * Used in: updateVehicle
 */
export const validateUpdateVehicle = [
  param("vehicleId")
    .exists({ checkNull: true, checkFalsy: true })
    .withMessage("VehicleId param is required")
    .isMongoId()
    .withMessage("VehicleId must be a valid id"),
  body("color")
    .optional()
    .isString()
    .withMessage("Vehicle color must be a string"),
  body("vehicleModel")
    .optional()
    .isString()
    .withMessage("Vehicle model must be a string"),
  body("plateNumber")
    .optional()
    .isString()
    .withMessage("Plate number must be a string"),
  body("vehicleType")
    .optional()
    .isIn(["truck", "car", "tricycle", "bicycle", "motorcycle"])
    .withMessage("Invalid vehicle type"),
  body("vehiclePicture")
    .optional()
    .isString()
    .withMessage("vehiclePicture must be a string"),
  body("license").optional().isString().withMessage("license must be a string"),
  body("primary")
    .optional()
    .isBoolean()
    .withMessage("Primary must be a boolean"),
  body("enabled")
    .optional()
    .isBoolean()
    .withMessage("Enabled must be a boolean"),
  checkErrors,
];

/**
 * Validation for getting a vehicle by ID (GET /api/driver/vehicles/:vehicleId)
 * Used in: getVehicleById, deleteVehicle, setPrimaryVehicle
 */
export const validateVehicleIdParam = [
  param("vehicleId")
    .exists({ checkNull: true, checkFalsy: true })
    .withMessage("VehicleId param is required")
    .isMongoId()
    .withMessage("VehicleId must be a valid id"),
  checkErrors,
];

/**
 * Validation for GET /api/driver/vehicles/plate/:plateNumber
 * Used in: getVehicleByPlateNumber
 */
export const validateVehiclePlateParam = [
  param("plateNumber")
    .exists({ checkNull: true, checkFalsy: true })
    .withMessage("Plate number param is required")
    .isString()
    .isLength({ min: 1 })
    .withMessage("Plate number must be non-empty"),
  checkErrors,
];

/**
 * Validation for PATCH /api/driver/vehicles/:vehicleId/set-primary
 * Used in: setPrimaryVehicle
 */
export const validateSetPrimaryVehicle = [
  param("vehicleId")
    .exists({ checkNull: true, checkFalsy: true })
    .withMessage("VehicleId param is required")
    .isMongoId()
    .withMessage("VehicleId must be a valid id"),
  checkErrors,
];
