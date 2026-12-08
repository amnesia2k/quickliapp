import { body, query } from "express-validator";
import { checkErrors } from ".";
import Driver from "../../models/Driver.model";
import { formatPhoneNumber } from "..";

// Driver Signup Validation
export const validateSignupDriver = [
  body("fullname")
    .exists({ checkNull: true, checkFalsy: true })
    .withMessage("Fullname is required")
    .isLength({ min: 3 })
    .withMessage("Fullname must have at least 3 characters"),
  body("phone")
    .exists({ checkNull: true, checkFalsy: true })
    .withMessage("Phone is required")
    .isMobilePhone("any")
    .withMessage("Provide a valid phone number")
    .custom(async (value) => {
      if (!value) return true;
      const existing = await Driver.findOne({
        phone: formatPhoneNumber(value, false, true, "234"),
        phoneVerified: true,
      });
      if (existing) throw new Error("Phone number is already registered.");
      return true;
    }),
  body("email")
    .exists({ checkNull: true, checkFalsy: true })
    .withMessage("Email is required")
    .isEmail()
    .withMessage("Provide a valid email")
    .custom(async (value) => {
      if (!value) return true;
      const existing = await Driver.findOne({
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
  body("driverType")
    .exists({ checkNull: true, checkFalsy: true })
    .withMessage("driverType is required")
    .isIn(["walker", "rider"])
    .withMessage("driverType must be either 'walker' or 'rider'"),

  checkErrors,
];

// Driver Login Validation
export const validateLoginDriver = [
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

// Driver Verify Mobile Validation
export const validateVerifyMobile = [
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

// Driver Verify Email Validation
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

// Driver Request OTP for Email Update
export const validateRequestOtpForEmailUpdate = [
  body("email")
    .exists({ checkNull: true, checkFalsy: true })
    .withMessage("Email is required")
    .isEmail()
    .withMessage("Provide a valid email"),
  checkErrors,
];

// Driver Request OTP for Mobile Update
export const validateRequestOtpForMobileUpdate = [
  body("phone")
    .exists({ checkNull: true, checkFalsy: true })
    .withMessage("Phone is required")
    .isMobilePhone("any")
    .withMessage("Provide a valid phone number"),
  checkErrors,
];

// Driver Setup Account
export const validateSetupAccount = [
  body("fullname")
    .optional()
    .isLength({ min: 3 })
    .withMessage("Fullname must have at least 3 characters"),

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
    .withMessage("Profile picture must be a string"),
  body("email")
    .optional()
    .isEmail()
    .withMessage("Provide a valid email")
    .custom(async (value) => {
      if (!value) return true;
      const existing = await Driver.findOne({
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
      const existing = await Driver.findOne({
        phone: formatPhoneNumber(value, false, true, "234"),
        phoneVerified: true,
      });
      if (existing) throw new Error("Phone number is already registered.");
      return true;
    }),
  checkErrors,
];

// Driver Update User Validation
export const validateUpdateUser = [
  body("fullname")
    .optional()
    .isLength({ min: 3 })
    .withMessage("Fullname must have at least 3 characters"),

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
    .withMessage("Profile picture must be a string"),

  // body("email")
  //   .optional()
  //   .isEmail()
  //   .withMessage("Provide a valid email")
  //   .custom(async (value) => {
  //     if (!value) return true;
  //     const existing = await Driver.findOne({
  //       email: value,
  //       emailVerified: true,
  //     });
  //     if (existing) throw new Error("Email is already registered.");
  //     return true;
  //   }),
  // body("phone")
  //   .optional()
  //   .isMobilePhone("any")
  //   .withMessage("Provide a valid phone number")
  //   .custom(async (value) => {
  //     if (!value) return true;
  //     const existing = await Driver.findOne({
  //       phone: formatPhoneNumber(value, false, true, "234"),
  //       phoneVerified: true,
  //     });
  //     if (existing) throw new Error("Phone number is already registered.");
  //     return true;
  //   }),
  checkErrors,
];

// Driver Verify Update Email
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

// Driver Verify Update Phone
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

// Refresh Driver Auth Token Validator
export const validateRefreshDriverAuthToken = [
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

export const validateAuthChangeEmail = [
  body("email")
    .exists({ checkNull: true, checkFalsy: true })
    .withMessage("Email is required")
    .isEmail()
    .withMessage("Provide a valid email")
    .custom(async (value) => {
      if (!value) return true;
      const existing = await Driver.findOne({
        email: value,
        emailVerified: true,
      });
      if (existing) throw new Error("Email is already registered.");
      return true;
    }),
  checkErrors,
];

export const validateAuthChangeMobile = [
  body("phone")
    .exists({ checkNull: true, checkFalsy: true })
    .withMessage("Phone is required")
    .isMobilePhone("any")
    .withMessage("Provide a valid phone number")
    .custom(async (value) => {
      if (!value) return true;
      const existing = await Driver.findOne({
        phone: formatPhoneNumber(value, false, true, "234"),
        phoneVerified: true,
      });
      if (existing) throw new Error("Phone number is already registered.");
      return true;
    }),
  checkErrors,
];

// Onboard Vehicle
export const validateOnboardVehicle = [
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
  body("license").optional().isString().withMessage("license must be a string"),
  checkErrors,
];
