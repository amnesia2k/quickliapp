import { body } from "express-validator";
import { checkErrors } from ".";

// Validate request OTP for withdrawal
export const validateRequestWithdrawOtp = [
  body("amount")
    .exists({ checkNull: true, checkFalsy: true })
    .withMessage("Amount is required")
    .isNumeric()
    .withMessage("Amount must be a number")
    .custom((val) => Number(val) > 0)
    .withMessage("Amount must be greater than zero"),
  checkErrors,
];

// Validate actual withdrawal request
export const validateWithdrawFromWallet = [
  body("amount")
    .exists({ checkNull: true, checkFalsy: true })
    .withMessage("Amount is required")
    .isNumeric()
    .withMessage("Amount must be a number")
    .custom((val) => Number(val) > 0)
    .withMessage("Amount must be greater than zero"),
  body("otp")
    .exists({ checkNull: true, checkFalsy: true })
    .withMessage("OTP is required")
    .isString()
    .withMessage("OTP must be a string"),
  body("bankAccountId")
    .exists({ checkNull: true, checkFalsy: true })
    .withMessage("Bank Account ID is required")
    .isMongoId()
    .withMessage("Bank Account ID must be a string"),
  checkErrors,
];
