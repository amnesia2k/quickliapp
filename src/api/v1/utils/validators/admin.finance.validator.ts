import { body, param } from "express-validator";
import { checkErrors } from ".";

export const validateAdjustUserBalance = [
  param("userId").isMongoId().withMessage("Invalid user ID"),
  body("amount")
    .isFloat({ gt: 0 })
    .withMessage("Amount must be a number greater than 0"),
  body("transactionDirection")
    .isIn(["credit", "debit"])
    .withMessage("Transaction direction must be either 'credit' or 'debit'"),
  body("description")
    .isString()
    .notEmpty()
    .withMessage("Description is required"),
  checkErrors,
];

export const validatePartialRefundUser = [
  param("orderId").isString().notEmpty().withMessage("Order ID is required"),
  body("amount")
    .isFloat({ gt: 0 })
    .withMessage("Amount must be a number greater than 0"),
  body("reason").isString().notEmpty().withMessage("Reason is required"),
  body("transactionType")
    .optional()
    .isIn(["credit", "debit"])
    .withMessage("Transaction type must be either 'credit' or 'debit'"),
  checkErrors,
];

export const validateAdjustVendorPayout = [
  param("transactionId").isMongoId().withMessage("Invalid transaction ID"),
  body("amount")
    .isFloat({ min: 0 })
    .withMessage("Amount must be a non-negative number"),
  body("reason").isString().notEmpty().withMessage("Reason is required"),
  body("transactionType")
    .optional()
    .isIn(["credit", "debit"])
    .withMessage("Transaction type must be either 'credit' or 'debit'"),
  checkErrors,
];
