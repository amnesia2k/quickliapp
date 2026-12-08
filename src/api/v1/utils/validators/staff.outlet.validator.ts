import { body, param } from "express-validator";
import { checkErrors } from ".";

// Update My Outlet Validator
export const validateUpdateMyOutlet = [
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

// Add Staff To My Outlet Validator
export const validateAddStaffToMyOutlet = [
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

// Remove Staff From My Outlet Validator
export const validateRemoveStaffFromMyOutlet = [
  body("staffId")
    .exists({ checkNull: true, checkFalsy: true })
    .withMessage("Staff ID is required")
    .isString()
    .withMessage("Staff ID must be a string"),
  checkErrors,
];
