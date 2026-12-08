import { body } from "express-validator";
import { checkErrors } from ".";

/**
 * Validator for cancelling an order (user-facing).
 *  cancelationReason is string and required, min 2 chars.
 */
export const validateUserOrderCancel = [
  body("cancelationReason")
    .exists({ checkNull: true, checkFalsy: true })
    .withMessage("cancelationReason is required")
    .isString()
    .withMessage("cancelationReason must be a string")
    .isLength({ min: 2 })
    .withMessage("cancelationReason must be at least 2 characters long"),
  checkErrors,
];
