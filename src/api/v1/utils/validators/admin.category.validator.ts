import { body, param } from "express-validator";
import { checkErrors } from ".";

export const validateCreateAdminCategory = [
  param("outletId")
    .exists({ checkNull: true, checkFalsy: true })
    .withMessage("Outlet ID is required")
    .isMongoId()
    .withMessage("Outlet ID must be a valid Mongo ID"),
  body("name")
    .exists({ checkNull: true, checkFalsy: true })
    .withMessage("Category name is required")
    .isString()
    .withMessage("Category name must be a string"),
  body("logo").optional().isString().withMessage("Logo must be a string"),
  body("description")
    .optional()
    .isString()
    .withMessage("Description must be a string"),
  checkErrors,
];
