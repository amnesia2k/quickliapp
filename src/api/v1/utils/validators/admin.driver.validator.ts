import { body, param, query } from "express-validator";
import { checkErrors } from ".";

const driverIdParam = [
  param("driverId").isMongoId().withMessage("Invalid driver id"),
];

export const validateGetAdminDrivers = [
  query("status")
    .optional()
    .isIn(["pending", "verified", "rejected", "review", "requested"])
    .withMessage(
      "status must be either pending, verified, rejected, review or rejected",
    ),
  query("search").optional().isString().trim(),
  query("page")
    .optional()
    .isInt({ min: 1 })
    .withMessage("page must be a positive integer")
    .toInt(),
  query("limit")
    .optional()
    .isInt({ min: 1, max: 100 })
    .withMessage("limit must be between 1 and 100")
    .toInt(),
  checkErrors,
];

export const validateAdminDriverById = [...driverIdParam, checkErrors];

export const validateApproveAdminDriver = [...driverIdParam, checkErrors];

export const validateApproveManyAdminDrivers = [
  body("driverIds")
    .isArray({ min: 1 })
    .withMessage("driverIds must be a non-empty array"),
  body("driverIds.*").isMongoId().withMessage("Each driverId must be valid"),
  checkErrors,
];

export const validateRejectAdminDriver = [...driverIdParam, checkErrors];

export const validateToggleSuspendAdminDriver = [
  ...driverIdParam,
  body("state")
    .optional()
    .isBoolean()
    .withMessage("state must be a boolean value")
    .toBoolean(),
  body("deactivated")
    .optional()
    .isBoolean()
    .withMessage("deactivated must be a boolean value")
    .toBoolean(),
  checkErrors,
];

export const validateUpdateDriverData = [
  ...driverIdParam,

  body("fullname").optional().isString().trim(),
  body("phone").optional().isString().trim(),
  body("email").optional().isEmail(),

  body("driverType")
    .optional()
    .isIn(["walker", "rider"])
    .withMessage("driverType must be walker or rider"),

  body("vehicle").optional().isObject(),

  body("vehicle.vehicleModel").optional().isString().trim(),
  body("vehicle.plateNumber").optional().isString().trim(),
  body("vehicle.color").optional().isString().trim(),
  body("vehicle.vehicleType")
    .optional()
    .isIn(["truck", "car", "tricycle", "bicycle", "motorcycle"]),
  body("vehicle.license").optional().isString().trim(),
  body("vehicle.vehiclePicture").optional().isString().trim(),

  checkErrors,
];
