import type { NextFunction, Request, Response } from "express";
import { body, query, validationResult } from "express-validator";
import {
  checkErrors,
  customModelValidator,
  duplicateValidator,
  isDuplicate,
} from ".";
import User from "../../models/User.model";

// export const validateGoogleSignin = [
//   body('idToken')
//     .exists({ checkNull: true, checkFalsy: true })
//     .isString()
//     .withMessage('idToken is required')
// ]

// export const validateLogin = [
//   body("email")
//     .exists({ checkNull: true, checkFalsy: true })
//     .withMessage("Email cannot be empty!")
//     .isEmail()
//     .withMessage('Email is not valid!'),

//   body("password")
//     .exists({ checkNull: true, checkFalsy: true })
//     .withMessage("Password is required!")
//     .trim()
// ]

export const validateLogin = [
  body("username")
    .isLength({ min: 3 })
    .withMessage("Provide a valid username!")
    .custom((value: string, { req }) => {
      const method = req.body.method;
      if (!["email", "phone"].includes(method)) {
        throw new Error("method must be either 'email' or 'phone'");
      }
      // For phone, check mobile phone format
      if (method === "phone") {
        if (!/^\+?\d{10,15}$/.test(value)) {
          throw new Error("Provide a valid phone number!");
        }
      }
      // For email, check email format
      if (method === "email") {
        // Simple email regex, you may use a better one or validator.js
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) {
          throw new Error("Provide a valid email!");
        }
      }
      // Custom model validation
      return true;
    }),

  body("method")
    .isIn(["email", "phone"])
    .withMessage("method must be either 'email' or 'phone'"),

  body("code")
    .exists({ checkNull: true, checkFalsy: true })
    .isString()
    .withMessage("code is required")
    .isLength({ min: 3 })
    .withMessage("code must be at least 3 characters long"),
  checkErrors,
];

export const validateVerifyPhone = [
  body("phone")
    .isLength({ min: 3 })
    .withMessage("Provide a valid phone number!")
    .isMobilePhone("any")
    .withMessage("Provide a valid phone number!"),
  // .custom((value: string) =>
  //   customModelValidator(
  //     {
  //       phone: value,
  //       verified: true,
  //     },
  //     User,
  //     "Phone is taken!",
  //   ),
  // ),
  body("code")
    .exists({ checkNull: true, checkFalsy: true })
    .isString()
    .withMessage("code is required")
    .isLength({ min: 3 })
    .withMessage("code must be at least 3 characters long"),
  checkErrors,
];

export const validateRequestOtp = [
  body("username")
    .isLength({ min: 3 })
    .withMessage("Provide a valid username!")
    .custom((value: string, { req }) => {
      const method = req.body.method;
      if (!["email", "phone"].includes(method)) {
        throw new Error("method must be either 'email' or 'phone'");
      }
      // For phone, check mobile phone format
      if (method === "phone") {
        if (!/^\+?\d{10,15}$/.test(value)) {
          throw new Error("Provide a valid phone number!");
        }
      }
      // For email, check email format
      if (method === "email") {
        // Simple email regex, you may use a better one or validator.js
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) {
          throw new Error("Provide a valid email!");
        }
      }
      // Custom model validation
      return true;
    }),

  body("method")
    .isIn(["email", "phone"])
    .withMessage("method must be either 'email' or 'phone'"),

  checkErrors,
];

// // using express validator middleware to check for errors in all fields for user model.
export const validateSignup = [
  // body("fullname")
  //   .exists({ checkNull: true, checkFalsy: true })
  //   .withMessage("Fullname cannot be empty!")
  //   .isLength({ min: 3 })
  //   .withMessage("Fullname must have at least 3 characters"),

  // body("email")
  //   .exists({ checkNull: true, checkFalsy: true })
  //   .withMessage("Email cannot be empty!")
  //   .isEmail()
  //   .withMessage("Provide a valid email!")
  //   .custom((value: string) =>
  //     duplicateValidator(value, "email", UserService.User),
  //   ),

  body("code")
    .exists({ checkNull: true, checkFalsy: true })
    .isString()
    .withMessage("code is required")
    .isLength({ min: 3 })
    .withMessage("code must be at least 3 characters long"),

  body("phone")
    // .optional()
    .isLength({ min: 3 })
    .withMessage("Provide a valid phone number!")
    .isMobilePhone("any")
    .withMessage("Provide a valid phone number!")
    .custom((value: string) =>
      customModelValidator(
        {
          phone: value,
          verified: true,
        },
        User,
        "Phone is taken!",
      ),
    ),
  checkErrors,
];

export const validateSetupAccount = [
  body("fullname")
    .optional()
    .exists({ checkNull: true, checkFalsy: true })
    .withMessage("Fullname cannot be empty!")
    .isLength({ min: 3 })
    .withMessage("Fullname must have at least 3 characters"),

  body("email")
    .optional()
    .exists({ checkNull: true, checkFalsy: true })
    .withMessage("Email cannot be empty!")
    .isEmail()
    .withMessage("Provide a valid email!")
    .custom((value: string) => duplicateValidator(value, "email", User)),

  body("phone")
    .optional()
    .isLength({ min: 3 })
    .withMessage("Provide a valid phone number!")
    .custom((value: string) => duplicateValidator(value, "phone", User)),
];

export const validateUpdateUser = [
  body("fullname")
    .optional()
    .exists({ checkNull: true, checkFalsy: true })
    .withMessage("Fullname cannot be empty!")
    .isLength({ min: 3 })
    .withMessage("Fullname must have at least 3 characters"),

  body("email")
    .optional()
    .exists({ checkNull: true, checkFalsy: true })
    .withMessage("Email cannot be empty!")
    .isEmail()
    .withMessage("Provide a valid email!")
    .custom((value: string) => duplicateValidator(value, "email", User)),

  body("phone")
    .optional()
    .isLength({ min: 3 })
    .withMessage("Provide a valid phone number!")
    .custom((value: string) => duplicateValidator(value, "phone", User)),

  checkErrors,
];

export const validateVerifyEmail = [
  body("email")
    .optional()
    .exists({ checkNull: true, checkFalsy: true })
    .withMessage("Email cannot be empty!")
    .isEmail()
    .withMessage("Provide a valid email!"),

  body("code")
    .exists({ checkNull: true, checkFalsy: true })
    .isString()
    .withMessage("code is required")
    .isLength({ min: 3 })
    .withMessage("code must be at least 3 characters long"),
  checkErrors,
];

export const validateTopupWallet = [
  body("amount")
    .exists({ checkNull: true, checkFalsy: true })
    .withMessage("Amount cannot be empty!")
    .isNumeric()
    .withMessage("Provide a valid amount!"),

  // body("email")
  //   .exists({ checkNull: true, checkFalsy: true })
  //   .withMessage("Email cannot be empty!")
  //   .isEmail()
  //   .withMessage("Provide a valid email!"),
];

// export const validateAccountSetup = [
//   body("accountType")
//     .optional()
//     .exists({ checkNull: true, checkFalsy: true })
//     .withMessage("accountType cannot be empty!")
//     .isLength({ min: 3 })
//     .withMessage("accountType must have at least 3 characters"),

//   body("workType")
//     .optional()
//     .exists({ checkNull: true, checkFalsy: true })
//     .withMessage("workType cannot be empty!")
//     .isLength({ min: 3 })
//     .withMessage("workType should have at least 3 characters"),

//   body("interests")
//     .optional()
//     .exists({ checkNull: true, checkFalsy: true })
//     .withMessage("interests cannot be empty!")
//     .isArray()
//     .withMessage("interests is required to be an array"),

//   body("noticedInterests")
//     .optional()
//     .exists({ checkNull: true, checkFalsy: true })
//     .withMessage("noticedInterests cannot be empty!")
//     .isArray()
//     .withMessage("noticedInterests is required to be an array"),

//   body("homeAreas")
//     .optional()
//     .exists({ checkNull: true, checkFalsy: true })
//     .withMessage("homeAreas cannot be empty!")
//     .isArray()
//     .withMessage("homeAreas is required to be an array"),

//   body("birthDate")
//     .optional()
//     .exists({ checkNull: true, checkFalsy: true })
//     .withMessage("birthDate cannot be empty!")
//     .isDate()
//     .withMessage("birthDate is required to be a date"),
// ]

export const validateEmailVerificationRequest = [
  body("email")
    .exists()
    .withMessage("Email address cannot be empty")
    .isEmail()
    .withMessage("Provide a valid email address!"),
];

export const validatePhoneVerificationRequest = [
  body("phone").exists().withMessage("Phone address cannot be empty"),
];

export const validateResetPassword = [
  body("password")
    .exists({ checkNull: true, checkFalsy: true })
    .withMessage("Password is required!")
    .isLength({ min: 8 })
    .withMessage("Password must have at least 8 characters")
    .trim(),
];

export const validateRequestResetPasswordDriver = [
  body("phone")
    .isLength({ min: 3 })
    .withMessage("Provide a valid phone number!"),
];

export const validateRequestResetPasswordUser = [
  body("email")
    .exists()
    .withMessage("Email address cannot be empty")
    .isEmail()
    .withMessage("Provide a valid email address!"),
];

export const validateRefreshUserAuthToken = [
  query("token")
    .exists({ checkNull: true, checkFalsy: true })
    .withMessage("Token is required")
    .isString()
    .withMessage("Token must be a string"),
  checkErrors,
];
