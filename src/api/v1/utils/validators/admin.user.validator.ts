import { body, param } from "express-validator";
import { checkErrors } from ".";

export const validateToggleInfluencerMode = [
  param("userId").isMongoId().withMessage("Invalid user ID"),
  body("enabled")
    .isBoolean()
    .withMessage("'enabled' must be a boolean (true or false)"),
  checkErrors,
];

export const validateCustomizeReferralCode = [
  param("userId").isMongoId().withMessage("Invalid user ID"),
  body("referralCode")
    .isString()
    .trim()
    .notEmpty()
    .withMessage("Referral code is required")
    .isLength({ min: 2 })
    .withMessage("Referral code must be at least 2 characters"),
  checkErrors,
];
