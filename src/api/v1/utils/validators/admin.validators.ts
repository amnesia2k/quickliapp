import { checkErrors, customModelValidator, duplicateValidator } from ".";
import { body, query } from "express-validator";
import { adminRoles } from "../data/permissions";

// Invite Admin validator
export const validateColdInviteAdmin = [
  body("fullname").isString().notEmpty().withMessage("Fullname is required"),
  body("email").isEmail().withMessage("A valid email is required"),
  body("role")
    .isIn(adminRoles)
    .withMessage("Role must be 'admin' or 'support'"),
  body("secret").isString().notEmpty().withMessage("Secret is required"),
  checkErrors,
];

export const validateInviteAdmin = [
  body("fullname").isString().notEmpty().withMessage("Fullname is required"),
  body("email").isEmail().withMessage("A valid email is required"),
  body("role")
    .isIn(adminRoles)
    .withMessage("Role must be 'admin' or 'support'"),
  checkErrors,
];

// Login Admin validator
export const validateLoginAdmin = [
  body("email").isEmail().withMessage("A valid email is required"),
  body("password").isString().notEmpty().withMessage("Password is required"),
  checkErrors,
];

// Request Admin Password Reset validator
export const validateRequestAdminPasswordReset = [
  body("email").isEmail().withMessage("A valid email is required"),
  checkErrors,
];

// Request Admin Password Reset validator
export const validateResetPassword = [
  body("email").isEmail().withMessage("A valid email is required"),
  body("newPassword")
    .exists({ checkNull: true, checkFalsy: true })
    .withMessage("Password is required")
    .isLength({ min: 8 })
    .withMessage("Password must have at least 8 characters"),
  body("code")
    .exists({ checkNull: true, checkFalsy: true })
    .withMessage("Verification code is required")
    .isLength({ min: 3 })
    .withMessage("Code must be at least 3 characters long"),
  checkErrors,
];

// Refresh Admin Auth Token validator
export const validateRefreshAdminAuthToken = [
  query("token")
    .exists({ checkNull: true, checkFalsy: true })
    .withMessage("Token is required")
    .isString()
    .withMessage("Token must be a string"),
  checkErrors,
];

// Update Admin profile validator (can be used for both setup and update)
export const validateUpdateAdmin = [
  // Optional fields, but if present must be strings, add .optional()
  body("fullname")
    .optional()
    .isString()
    .notEmpty()
    .withMessage("Fullname must be a non-empty string"),
  body("location")
    .optional()
    .isObject()
    .withMessage("Location must be an object"),
  body("location.lat")
    .optional({ nullable: true })
    .isNumeric()
    .withMessage("Location latitude (lat) must be a number"),
  body("location.lng")
    .optional({ nullable: true })
    .isNumeric()
    .withMessage("Location longitude (lng) must be a number"),
  body("location.address")
    .optional({ nullable: true })
    .isString()
    .withMessage("Location address must be a string"),
  body("location.city")
    .optional({ nullable: true })
    .isString()
    .withMessage("Location city must be a string"),
  body("location.country")
    .optional({ nullable: true })
    .isString()
    .withMessage("Location country must be a string"),

  body("profilePicture")
    .optional()
    .isString()
    .notEmpty()
    .withMessage("ProfilePicture must be a non-empty string"),
  checkErrors,
];
