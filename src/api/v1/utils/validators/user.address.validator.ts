import { body, param } from "express-validator";
import { checkErrors } from ".";

// Validate addressId param (for routes with :addressId)
export const validateAddressIdParam = [
  param("addressId")
    .exists({ checkNull: true, checkFalsy: true })
    .withMessage("addressId is required")
    .isMongoId()
    .withMessage("addressId must be a valid MongoDB ObjectId"),
  checkErrors,
];

// Validator for creating a new user address
export const validateCreateUserAddress = [
  body("lat")
    .exists({ checkNull: true, checkFalsy: true })
    .withMessage("Latitude (lat) is required")
    .isFloat({ min: -90, max: 90 })
    .withMessage("Latitude must be a valid number between -90 and 90"),
  body("lng")
    .exists({ checkNull: true, checkFalsy: true })
    .withMessage("Longitude (lng) is required")
    .isFloat({ min: -180, max: 180 })
    .withMessage("Longitude must be a valid number between -180 and 180"),
  body("address")
    .exists({ checkNull: true, checkFalsy: true })
    .withMessage("Address is required")
    .isString()
    .withMessage("Address must be a string")
    .isLength({ min: 5 })
    .withMessage("Address must be at least 5 characters long"),
  body("city")
    .exists({ checkNull: true, checkFalsy: true })
    .withMessage("City is required")
    .isString()
    .withMessage("City must be a string")
    .isLength({ min: 2 })
    .withMessage("City must be at least 2 characters long"),
  body("country")
    .exists({ checkNull: true, checkFalsy: true })
    .withMessage("Country is required")
    .isString()
    .withMessage("Country must be a string")
    .isLength({ min: 2 })
    .withMessage("Country must be at least 2 characters long"),
  body("label").optional().isString().withMessage("Label must be a string"),
  body("isDefault")
    .optional()
    .isBoolean()
    .withMessage("isDefault must be a boolean"),
  // userId is usually from req.user, but allow in body for admin/edge cases
  body("userId")
    .optional()
    .isMongoId()
    .withMessage("userId must be a valid MongoDB ObjectId"),
  checkErrors,
];

// Validator for updating a user address
export const validateUpdateUserAddress = [
  body("lat")
    .optional()
    .isFloat({ min: -90, max: 90 })
    .withMessage("Latitude must be a valid number between -90 and 90"),
  body("lng")
    .optional()
    .isFloat({ min: -180, max: 180 })
    .withMessage("Longitude must be a valid number between -180 and 180"),
  body("address")
    .optional()
    .isString()
    .withMessage("Address must be a string")
    .isLength({ min: 5 })
    .withMessage("Address must be at least 5 characters long"),
  body("city")
    .optional()
    .isString()
    .withMessage("City must be a string")
    .isLength({ min: 2 })
    .withMessage("City must be at least 2 characters long"),
  body("country")
    .optional()
    .isString()
    .withMessage("Country must be a string")
    .isLength({ min: 2 })
    .withMessage("Country must be at least 2 characters long"),
  body("label").optional().isString().withMessage("Label must be a string"),
  body("isDefault")
    .optional()
    .isBoolean()
    .withMessage("isDefault must be a boolean"),
  checkErrors,
];

// Validator for deleting a user address (just param)
export const validateDeleteUserAddress = [
  param("addressId")
    .exists({ checkNull: true, checkFalsy: true })
    .withMessage("addressId is required")
    .isMongoId()
    .withMessage("addressId must be a valid MongoDB ObjectId"),
  checkErrors,
];
