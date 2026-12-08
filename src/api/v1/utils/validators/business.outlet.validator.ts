import { body, param } from "express-validator";
import { checkErrors } from ".";

// Create Outlet Validator
export const validateCreateOutlet = [
  body("name")
    .exists({ checkNull: true, checkFalsy: true })
    .withMessage("Outlet name is required")
    .isString()
    .withMessage("Outlet name must be a string"),
  body("phone")
    .optional()
    .isString()
    .withMessage("Phone number must be a string"),
  body("email").optional().isEmail().withMessage("Email must be valid"),
  body("location")
    .exists({ checkNull: true })
    .withMessage("Location is required")
    .isObject()
    .withMessage("Location must be an object"),
  body("openingHours")
    .optional()
    .isArray()
    .withMessage("Opening hours must be an array"),
  body("managerId")
    .optional()
    .isString()
    .withMessage("Manager ID must be a string"),
  body("online").optional().isBoolean().withMessage("Online must be a boolean"),
  body("status")
    .optional()
    .isIn(["active", "inactive"])
    .withMessage("Status must be either 'active' or 'inactive'"),
  checkErrors,
];

// Update Outlet Validator
export const validateUpdateOutlet = [
  body("name")
    .optional()
    .isString()
    .withMessage("Outlet name must be a string"),
  body("phone")
    .optional()
    .isString()
    .withMessage("Phone number must be a string"),
  body("email").optional().isEmail().withMessage("Email must be valid"),
  body("location")
    .optional()
    .isObject()
    .withMessage("Location must be an object"),
  body("openingHours")
    .optional()
    .isArray()
    .withMessage("Opening hours must be an array"),
  body("managerId")
    .optional()
    .isString()
    .withMessage("Manager ID must be a string"),
  body("online").optional().isBoolean().withMessage("Online must be a boolean"),
  body("status")
    .optional()
    .isIn(["active", "inactive"])
    .withMessage("Status must be either 'active' or 'inactive'"),
  checkErrors,
];

// Add Staff To Outlet Validator
export const validateAddStaffToOutlet = [
  body("staffId")
    .exists({ checkNull: true, checkFalsy: true })
    .withMessage("Staff ID is required")
    .isString()
    .withMessage("Staff ID must be a string"),
  body("role")
    .optional()
    .isIn(["manager", "support"])
    .withMessage("Role must be one of: manager, support"),
  checkErrors,
];

// Remove Staff From Outlet Validator
export const validateRemoveStaffFromOutlet = [
  param("staffId")
    .exists({ checkNull: true, checkFalsy: true })
    .withMessage("Staff ID is required")
    .isString()
    .withMessage("Staff ID must be a string"),
  checkErrors,
];

// Get Outlet By Id Validator
export const validateGetOutletById = [
  param("outletId")
    .exists({ checkNull: true, checkFalsy: true })
    .withMessage("Outlet ID is required")
    .isString()
    .withMessage("Outlet ID must be a string"),
  checkErrors,
];

// Get Staff By Outlet Validator
export const validateGetStaffByOutlet = [
  param("outletId")
    .exists({ checkNull: true, checkFalsy: true })
    .withMessage("Outlet ID is required")
    .isString()
    .withMessage("Outlet ID must be a string"),
  checkErrors,
];

// Get Outlets By Manager Validator
export const validateGetOutletsByManager = [
  param("staffId")
    .exists({ checkNull: true, checkFalsy: true })
    .withMessage("Staff ID is required")
    .isString()
    .withMessage("Staff ID must be a string"),
  checkErrors,
];
