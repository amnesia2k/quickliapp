import { body, param, query } from "express-validator";
import { checkErrors } from ".";

// --- CardId param validator ---
export const validateCardIdParam = [
  param("cardId")
    .exists({ checkNull: true, checkFalsy: true })
    .withMessage("cardId is required")
    .isMongoId()
    .withMessage("cardId must be a valid ObjectId"),
  checkErrors,
];

// --- Get User Cards Validator (query param for userId is optional for admin/edge) ---
export const validateGetUserCards = [
  query("userId")
    .optional()
    .isMongoId()
    .withMessage("userId must be a valid ObjectId"),
  checkErrors,
];

// --- Set User Default Card Validator ---
export const validateSetUserDefaultCard = [
  param("cardId")
    .exists({ checkNull: true, checkFalsy: true })
    .withMessage("cardId is required")
    .isMongoId()
    .withMessage("cardId must be a valid ObjectId"),
  body("userId")
    .optional()
    .isMongoId()
    .withMessage("userId must be a valid ObjectId"),
  checkErrors,
];

// --- Delete User Card Validator ---
export const validateDeleteUserCard = [
  param("cardId")
    .exists({ checkNull: true, checkFalsy: true })
    .withMessage("cardId is required")
    .isMongoId()
    .withMessage("cardId must be a valid ObjectId"),
  checkErrors,
];
