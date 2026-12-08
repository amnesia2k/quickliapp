import { body, param } from "express-validator";
import { checkErrors } from ".";

// Create Product Validator (based on CreateProductDTO)
export const validateCreateProduct = [
  body("name")
    .exists({ checkNull: true, checkFalsy: true })
    .withMessage("Product name is required")
    .isString()
    .withMessage("Product name must be a string"),
  body("categoryId")
    .exists({ checkNull: true, checkFalsy: true })
    .withMessage("Category ID is required")
    .isString()
    .withMessage("Category ID must be a string"),
  body("price")
    .exists({ checkNull: true })
    .withMessage("Price is required")
    .isNumeric()
    .withMessage("Price must be a number"),
  body("currency")
    .optional()
    .isString()
    .withMessage("Currency must be a string"),
  body("productType")
    .exists({ checkNull: true, checkFalsy: true })
    .withMessage("Product type is required")
    .isIn(["fixed", "on-demand"])
    .withMessage("Product type must be either 'fixed' or 'on-demand'"),
  body("availableQuantity")
    .optional()
    .isNumeric()
    .withMessage("Available quantity must be a number"),
  body("inStock")
    .optional()
    .isBoolean()
    .withMessage("inStock must be a boolean"),
  body("isVisible")
    .optional()
    .isBoolean()
    .withMessage("isVisible must be a boolean"),
  body("description")
    .optional()
    .isString()
    .withMessage("Description must be a string"),
  body("tags")
    .optional()
    .isArray()
    .withMessage("Tags must be an array of strings"),
  body("images")
    .optional()
    .isArray()
    .withMessage("Images must be an array of strings"),
  // body("variants")
  //   .optional()
  //   .isArray()
  //   .withMessage("Variants must be an array"),
  // body("options").optional().isArray().withMessage("Options must be an array"),
  body("unitOfMeasure")
    .optional()
    .isString()
    .withMessage("Unit of measure must be a string"),

  // Variants validation (array of choice groups)
  body("variants")
    .optional()
    .isArray()
    .withMessage("Variants must be an array"),
  body("variants.*.name")
    .if(body("variants").exists())
    .isString()
    .withMessage("Each variant group must have a 'name' of type string")
    .notEmpty()
    .withMessage("Each variant group 'name' cannot be empty"),
  body("variants.*.isRequired")
    .optional()
    .isBoolean()
    .withMessage("'isRequired' in variant group must be a boolean"),
  body("variants.*.items")
    .if(body("variants").exists())
    .isArray()
    .withMessage("'items' in variant group must be an array"),
  body("variants.*.items.*.name")
    .if(body("variants").exists())
    .isString()
    .withMessage("Each item in variant group must have a 'name' of type string")
    .notEmpty()
    .withMessage("Each item in variant group 'name' cannot be empty"),
  body("variants.*.items.*.price")
    .optional()
    .isNumeric()
    .withMessage("If provided, 'price' in variant item must be a number"),

  // Options validation (array of choice groups)
  body("options").optional().isArray().withMessage("Options must be an array"),
  body("options.*.name")
    .if(body("options").exists())
    .isString()
    .withMessage("Each option group must have a 'name' of type string")
    .notEmpty()
    .withMessage("Each option group 'name' cannot be empty"),
  body("options.*.isRequired")
    .optional()
    .isBoolean()
    .withMessage("'isRequired' in option group must be a boolean"),
  body("options.*.items")
    .if(body("options").exists())
    .isArray()
    .withMessage("'items' in option group must be an array"),
  body("options.*.items.*.name")
    .if(body("options").exists())
    .isString()
    .withMessage("Each item in option group must have a 'name' of type string")
    .notEmpty()
    .withMessage("Each item in option group 'name' cannot be empty"),
  body("options.*.items.*.price")
    .optional()
    .isNumeric()
    .withMessage("If provided, 'price' in option item must be a number"),

  checkErrors,
];

// Update Product Validator (all fields optional, but productId required in param)
export const validateUpdateProduct = [
  param("productId")
    .exists({ checkNull: true, checkFalsy: true })
    .withMessage("Product ID is required")
    .isString()
    .withMessage("Product ID must be a string"),
  body("name")
    .optional()
    .isString()
    .withMessage("Product name must be a string"),
  body("categoryId")
    .optional()
    .isString()
    .withMessage("Category ID must be a string"),
  body("price").optional().isNumeric().withMessage("Price must be a number"),
  body("currency")
    .optional()
    .isString()
    .withMessage("Currency must be a string"),
  body("productType")
    .optional()
    .exists({ checkNull: true, checkFalsy: true })
    .withMessage("Product type is required")
    .isIn(["fixed", "on-demand"])
    .withMessage("Product type must be either 'fixed' or 'on-demand'"),
  body("availableQuantity")
    .optional()
    .isNumeric()
    .withMessage("Available quantity must be a number"),
  body("inStock")
    .optional()
    .isBoolean()
    .withMessage("inStock must be a boolean"),
  body("isVisible")
    .optional()
    .isBoolean()
    .withMessage("isVisible must be a boolean"),
  body("description")
    .optional()
    .isString()
    .withMessage("Description must be a string"),
  body("tags")
    .optional()
    .isArray()
    .withMessage("Tags must be an array of strings"),
  body("images")
    .optional()
    .isArray()
    .withMessage("Images must be an array of strings"),
  body("variants")
    .optional()
    .isArray()
    .withMessage("Variants must be an array"),
  body("options").optional().isArray().withMessage("Options must be an array"),
  body("unitOfMeasure")
    .optional()
    .isString()
    .withMessage("Unit of measure must be a string"),
  checkErrors,
];

// Get Product By ID Validator
export const validateGetProductById = [
  param("productId")
    .exists({ checkNull: true, checkFalsy: true })
    .withMessage("Product ID is required")
    .isString()
    .withMessage("Product ID must be a string"),
  checkErrors,
];

// Delete Product Validator
export const validateDeleteProduct = [
  param("productId")
    .exists({ checkNull: true, checkFalsy: true })
    .withMessage("Product ID is required")
    .isString()
    .withMessage("Product ID must be a string"),
  checkErrors,
];
