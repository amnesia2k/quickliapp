import { body, query } from "express-validator";
import { checkErrors } from ".";

export const validateBroadcastAnnouncement = [
  body("audience")
    .isIn(["riders", "users", "vendors", "all"])
    .withMessage("Audience must be one of: riders, users, vendors, all"),
  body("title")
    .isString()
    .notEmpty()
    .withMessage("Title is required and must be a string"),
  body("message")
    .isString()
    .notEmpty()
    .withMessage("Message is required and must be a string"),
  body("location")
    .optional()
    .isString()
    .withMessage("Location must be a string"),
  checkErrors,
];

export const validateGetLocations = [
  query("search")
    .optional()
    .isString()
    .withMessage("Search query must be a string"),
  query("scope")
    .optional()
    .isIn(["address", "city", "state", "country"])
    .withMessage("Scope must be one of: address, city, state, country"),
  query("page")
    .optional()
    .isInt({ min: 1 })
    .toInt()
    .withMessage("Page must be a positive integer"),
  query("limit")
    .optional()
    .isInt({ min: 1 })
    .toInt()
    .withMessage("Limit must be a positive integer"),
  checkErrors,
];
