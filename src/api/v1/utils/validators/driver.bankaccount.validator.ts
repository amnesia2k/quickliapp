import { body, param } from "express-validator";
import { checkErrors } from ".";

// Validate creating a new bank account for a driver
export const validateCreateBankAccount = [
  body("accountName")
    .isString()
    .notEmpty()
    .withMessage("Account name is required."),
  body("accountNumber")
    .isString()
    .notEmpty()
    .withMessage("Account number is required."),
  body("bankName").isString().notEmpty().withMessage("Bank name is required."),
  body("bankCode")
    .optional()
    .isString()
    .withMessage("Bank code must be a string."),
  body("accountType")
    .isIn(["nuban", "ghs_account", "ach", "iban", "mobile_money", "other"])
    .withMessage(
      "Account type must be one of: nuban, ghs_account, ach, iban, mobile_money, other",
    ),
  checkErrors,
];

// Validate getting a bank account by its id
export const validateGetBankAccountById = [
  param("accountId")
    .isString()
    .notEmpty()
    .withMessage("Account ID is required."),
  checkErrors,
];

// Validate updating a bank account for a driver
export const validateUpdateBankAccount = [
  param("accountId")
    .isString()
    .notEmpty()
    .withMessage("Account ID is required."),
  body("accountName")
    .optional()
    .isString()
    .withMessage("Account name must be a string."),
  body("accountNumber")
    .optional()
    .isString()
    .withMessage("Account number must be a string."),
  body("bankName")
    .optional()
    .isString()
    .withMessage("Bank name must be a string."),
  body("bankCode")
    .optional()
    .isString()
    .withMessage("Bank code must be a string."),
  body("accountType")
    .optional()
    .isIn(["nuban", "ghs_account", "ach", "iban", "mobile_money", "other"])
    .withMessage(
      "Account type must be one of: nuban, ghs_account, ach, iban, mobile_money, other",
    ),
  body("currency")
    .optional()
    .isString()
    .withMessage("Currency must be a string."),
  body("country")
    .optional()
    .isString()
    .withMessage("Country must be a string."),
  checkErrors,
];

// Validate deleting a bank account for a driver
export const validateDeleteBankAccount = [
  param("accountId")
    .isString()
    .notEmpty()
    .withMessage("Account ID is required."),
  checkErrors,
];
