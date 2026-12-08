import { body, param, query } from "express-validator";
import { checkErrors } from ".";

// ✅ Send a chat message
export const validateSendChatMessage = [
  param("deliveryId")
    .exists()
    .withMessage("Delivery ID is required.")
    .isString()
    .notEmpty()
    .withMessage("Delivery ID cannot be empty."),

  body("message")
    .exists({ checkFalsy: true })
    .withMessage("Message is required.")
    .isString()
    .trim()
    .isLength({ min: 1 })
    .withMessage("Message cannot be empty."),

  checkErrors,
];

//seen message
export const validateMarkMessageAsSeen = [
  param("messageId")
    .exists()
    .withMessage("Message ID is required.")
    .isString()
    .notEmpty()
    .withMessage("Message ID cannot be empty.")
    .isMongoId()
    .withMessage("Invalid message ID format."),

  checkErrors,
];

// Get delivery chat messages
export const validateGetChatMessages = [
  param("deliveryId")
    .exists()
    .withMessage("Delivery ID is required.")
    .isString()
    .notEmpty()
    .withMessage("Delivery ID cannot be empty."),

  query("page")
    .optional()
    .isInt({ min: 1 })
    .withMessage("Page must be a positive integer."),

  query("limit")
    .optional()
    .isInt({ min: 1, max: 100 })
    .withMessage("Limit must be between 1 and 100."),

  query("sort")
    .optional()
    .isIn(["1", "-1"])
    .withMessage("Sort must be either 1 (ascending) or -1 (descending)."),

  checkErrors,
];
