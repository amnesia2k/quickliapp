import { body, query } from "express-validator";
import { checkErrors } from ".";

// User: Send a thought
export const validateSendThought = [
  body("category")
    .exists()
    .withMessage("Category is required.")
    .isString()
    .notEmpty()
    .withMessage("Category cannot be empty.")
    .isIn(["suggest", "improve", "complain"])
    .withMessage(
      "Invalid category value. Must be one of: suggest, improve, or complain.",
    ),

  body("message")
    .exists({ checkFalsy: true })
    .withMessage("Message is required.")
    .isString()
    .trim()
    .isLength({ min: 1 })
    .withMessage("Message cannot be empty."),

  checkErrors,
];

// User: Get user thoughts (pagination optional)
export const validateGetUserThoughts = [
  query("page")
    .optional()
    .isInt({ min: 1 })
    .withMessage("Page must be a positive integer."),
  query("limit")
    .optional()
    .isInt({ min: 1 })
    .withMessage("Limit must be a positive integer."),
  checkErrors,
];

// Admin: Get all thoughts with optional filters
export const validateGetAllThoughts = [
  query("category")
    .optional()
    .isIn(["suggest", "improve", "complain"])
    .withMessage("Invalid category value."),
  query("page")
    .optional()
    .isInt({ min: 1 })
    .withMessage("Page must be a positive integer."),
  query("limit")
    .optional()
    .isInt({ min: 1 })
    .withMessage("Limit must be a positive integer."),
  checkErrors,
];
