import { body, param } from "express-validator";
import { checkErrors } from ".";

// Create Category Validator
export const validateCreateCategory = [
  // (req, res, next) => {
  //   console.log(req.params, "<<<< params");
  //   next();
  // },

  body("name")
    .exists({ checkNull: true, checkFalsy: true })
    .withMessage("Category name is required")
    .isString()
    .withMessage("Category name must be a string"),
  param("outletId")
    .exists({ checkNull: true, checkFalsy: true })
    .withMessage("Outlet ID is required")
    .isString()
    .withMessage("Outlet ID must be a string"),
  body("logo").optional().isString().withMessage("Logo must be a string"),
  body("description")
    .optional()
    .isString()
    .withMessage("Description must be a string"),
  checkErrors,
];

// Update Category Validator
export const validateUpdateCategory = [
  param("categoryId")
    .exists({ checkNull: true, checkFalsy: true })
    .withMessage("Category ID is required")
    .isString()
    .withMessage("Category ID must be a string"),
  body("name")
    .optional()
    .isString()
    .withMessage("Category name must be a string"),
  body("logo").optional().isString().withMessage("Logo must be a string"),
  body("description")
    .optional()
    .isString()
    .withMessage("Description must be a string"),
  checkErrors,
];

// Get Category By Id Validator
export const validateGetCategoryById = [
  param("categoryId")
    .exists({ checkNull: true, checkFalsy: true })
    .withMessage("Category ID is required")
    .isString()
    .withMessage("Category ID must be a string"),
  checkErrors,
];

// Delete Category Validator
export const validateDeleteCategory = [
  param("categoryId")
    .exists({ checkNull: true, checkFalsy: true })
    .withMessage("Category ID is required")
    .isString()
    .withMessage("Category ID must be a string"),
  checkErrors,
];
