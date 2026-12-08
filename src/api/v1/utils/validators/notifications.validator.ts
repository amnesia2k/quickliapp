import { body, query } from "express-validator";
import { checkErrors } from ".";

export const validateGetNotifications = [
  query("activityType").optional().isString().withMessage("Invalid activity"),
  query("read")
    .optional()
    .isBoolean()
    .withMessage("read must be boolean")
    .toBoolean(),
  query("page")
    .optional()
    .isInt({ min: 1 })
    .withMessage("page must be a positive integer")
    .toInt(),
  query("limit")
    .optional()
    .isInt({ min: 1 })
    .withMessage("limit must be a positive integer")
    .toInt(),
  query("sort").optional().isString().withMessage("sort must be a string"),
  checkErrors,
];

export const validateMarkNotificationsAsRead = [
  body("ids")
    .isArray({ min: 1 })
    .withMessage("ids must be a non-empty array of notification ids"),
  body("ids.*")
    .isMongoId()
    .withMessage("each id must be a valid Mongo ObjectId"),
  checkErrors,
];
