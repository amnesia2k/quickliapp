import { body, query } from "express-validator";
import { checkErrors, customModelValidator, duplicateValidator } from ".";
import Vendor from "../../models/Vendor.model";

// Vendor Signup Validation
export const validateSignup = [
  body("fullname")
    .exists({ checkNull: true, checkFalsy: true })
    .withMessage("Fullname is required")
    .isLength({ min: 3 })
    .withMessage("Fullname must have at least 3 characters"),
  body("phone")
    .optional()
    .isMobilePhone("any")
    .withMessage("Provide a valid phone number")
    .custom(async (value) => {
      if (!value) return true;
      const existing = await Vendor.findOne({
        phone: value,
        phoneVerified: true,
      });
      if (existing) throw new Error("Phone number is already registered.");
      return true;
    }),
  body("email")
    .optional()
    .isEmail()
    .withMessage("Provide a valid email")
    .custom(async (value) => {
      if (!value) return true;
      const existing = await Vendor.findOne({
        email: value,
        emailVerified: true,
      });
      if (existing) throw new Error("Email is already registered.");
      return true;
    }),
  body("password")
    .exists({ checkNull: true, checkFalsy: true })
    .withMessage("Password is required")
    .isLength({ min: 8 })
    .withMessage("Password must have at least 8 characters"),
  checkErrors,
];

// Vendor Login Validation
export const validateLogin = [
  body("username")
    .exists({ checkNull: true, checkFalsy: true })
    .withMessage("Username is required")
    .custom((value, { req }) => {
      const method = req.body.method;
      if (!["email", "phone"].includes(method)) {
        throw new Error("method must be either 'email' or 'phone'");
      }
      if (method === "phone") {
        if (!/^\+?\d{10,15}$/.test(value)) {
          throw new Error("Provide a valid phone number");
        }
      }
      if (method === "email") {
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) {
          throw new Error("Provide a valid email");
        }
      }
      return true;
    }),
  body("method")
    .exists({ checkNull: true, checkFalsy: true })
    .isIn(["email", "phone"])
    .withMessage("method must be either 'email' or 'phone'"),
  body("password")
    .exists({ checkNull: true, checkFalsy: true })
    .withMessage("Password is required")
    .isLength({ min: 8 })
    .withMessage("Password must have at least 8 characters"),
  checkErrors,
];

// Vendor Verify Mobile Validation
export const validateVerifyPhone = [
  body("phone")
    .exists({ checkNull: true, checkFalsy: true })
    .withMessage("Phone is required")
    .isMobilePhone("any")
    .withMessage("Provide a valid phone number"),
  body("code")
    .exists({ checkNull: true, checkFalsy: true })
    .withMessage("Verification code is required")
    .isLength({ min: 3 })
    .withMessage("Code must be at least 3 characters long"),
  checkErrors,
];

// Vendor Verify Email Validation
export const validateVerifyEmail = [
  body("email")
    .exists({ checkNull: true, checkFalsy: true })
    .withMessage("Email is required")
    .isEmail()
    .withMessage("Provide a valid email"),
  body("code")
    .exists({ checkNull: true, checkFalsy: true })
    .withMessage("Verification code is required")
    .isLength({ min: 3 })
    .withMessage("Code must be at least 3 characters long"),
  checkErrors,
];

// Vendor Setup Account Validation
export const validateSetupAccount = [
  body("fullname")
    .optional()
    .isLength({ min: 3 })
    .withMessage("Fullname must have at least 3 characters"),
  body("location")
    .optional()
    .isObject()
    .withMessage("Location must be an object"),
  body("profilePicture")
    .optional()
    .isString()
    .withMessage("Profile picture must be a string"),
  body("email")
    .optional()
    .isEmail()
    .withMessage("Provide a valid email")
    .custom(async (value) => {
      if (!value) return true;
      const existing = await Vendor.findOne({
        email: value,
        emailVerified: true,
      });
      if (existing) throw new Error("Email is already registered.");
      return true;
    }),
  body("phone")
    .optional()
    .isMobilePhone("any")
    .withMessage("Provide a valid phone number")
    .custom(async (value) => {
      if (!value) return true;
      const existing = await Vendor.findOne({
        phone: value,
        phoneVerified: true,
      });
      if (existing) throw new Error("Phone number is already registered.");
      return true;
    }),
  checkErrors,
];

// Vendor Update User Validation (for PATCH/PUT)
export const validateUpdateUser = [
  body("fullname")
    .optional()
    .isLength({ min: 3 })
    .withMessage("Fullname must have at least 3 characters"),
  body("location")
    .optional()
    .isObject()
    .withMessage("Location must be an object"),
  body("profilePicture")
    .optional()
    .isString()
    .withMessage("Profile picture must be a string"),
  body("email")
    .optional()
    .isEmail()
    .withMessage("Provide a valid email")
    .custom(async (value) => {
      if (!value) return true;
      const existing = await Vendor.findOne({
        email: value,
        emailVerified: true,
      });
      if (existing) throw new Error("Email is already registered.");
      return true;
    }),
  body("phone")
    .optional()
    .isMobilePhone("any")
    .withMessage("Provide a valid phone number")
    .custom(async (value) => {
      if (!value) return true;
      const existing = await Vendor.findOne({
        phone: value,
        phoneVerified: true,
      });
      if (existing) throw new Error("Phone number is already registered.");
      return true;
    }),
  checkErrors,
];

// Vendor Verify Update Email Validation
export const validateVerifyUpdateEmail = [
  body("email")
    .exists({ checkNull: true, checkFalsy: true })
    .withMessage("Email is required")
    .isEmail()
    .withMessage("Provide a valid email"),
  body("code")
    .exists({ checkNull: true, checkFalsy: true })
    .withMessage("Verification code is required")
    .isLength({ min: 3 })
    .withMessage("Code must be at least 3 characters long"),
  checkErrors,
];

// Vendor Verify Update Phone Validation
export const validateVerifyUpdatePhone = [
  body("phone")
    .exists({ checkNull: true, checkFalsy: true })
    .withMessage("Phone is required")
    .isMobilePhone("any")
    .withMessage("Provide a valid phone number"),
  body("code")
    .exists({ checkNull: true, checkFalsy: true })
    .withMessage("Verification code is required")
    .isLength({ min: 3 })
    .withMessage("Code must be at least 3 characters long"),
  checkErrors,
];

// Vendor Request OTP for Email Update
export const validateRequestOtpForEmailUpdate = [
  body("email")
    .exists({ checkNull: true, checkFalsy: true })
    .withMessage("Email is required")
    .isEmail()
    .withMessage("Provide a valid email"),
  checkErrors,
];

// Vendor Request OTP for Mobile Update
export const validateRequestOtpForMobileUpdate = [
  body("phone")
    .exists({ checkNull: true, checkFalsy: true })
    .withMessage("Phone is required")
    .isMobilePhone("any")
    .withMessage("Provide a valid phone number"),
  checkErrors,
];

// Refresh Vendor Auth Token Validator
export const validateRefreshVendorAuthToken = [
  query("token")
    .exists({ checkNull: true, checkFalsy: true })
    .withMessage("Token is required")
    .isString()
    .withMessage("Token must be a string"),
  checkErrors,
];

export const validateRequestPasswordReset = [
  body("email").optional().isEmail().withMessage("Email must be valid"),
  body("phone")
    .optional()
    .isString()
    .withMessage("Phone number must be a string"),
  body().custom((value, { req }) => {
    if (!req.body.email && !req.body.phone) {
      throw new Error("Either email or phone is required");
    }
    return true;
  }),
  checkErrors,
];

// Reset Password Validator
export const validateResetPassword = [
  body("code")
    .exists({ checkNull: true, checkFalsy: true })
    .withMessage("OTP code is required")
    .isString()
    .withMessage("OTP code must be a string"),
  body("newPassword")
    .exists({ checkNull: true, checkFalsy: true })
    .withMessage("New password is required")
    .isString()
    .withMessage("New password must be a string"),
  body("email").optional().isEmail().withMessage("Email must be valid"),
  body("phone")
    .optional()
    .isString()
    .withMessage("Phone number must be a string"),
  body().custom((value, { req }) => {
    if (!req.body.email && !req.body.phone) {
      throw new Error("Either email or phone is required");
    }
    return true;
  }),
  checkErrors,
];
