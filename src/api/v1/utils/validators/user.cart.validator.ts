import { body, param, query } from "express-validator";
import { checkErrors } from ".";

// --- CartId and itemId param validators ---
export const validateCartIdParam = [
  param("cartId")
    .exists({ checkNull: true, checkFalsy: true })
    .withMessage("cartId is required")
    .isMongoId()
    .withMessage("cartId must be a valid ObjectId"),
  checkErrors,
];

export const validateItemIdParam = [
  param("itemId")
    .exists({ checkNull: true, checkFalsy: true })
    .withMessage("itemId is required")
    .isMongoId()
    .withMessage("itemId must be a valid ObjectId"),
  checkErrors,
];

export const validateOutletIdParam = [
  param("outletId")
    .exists({ checkNull: true, checkFalsy: true })
    .withMessage("outletId is required")
    .isMongoId()
    .withMessage("outletId must be a valid ObjectId"),
  checkErrors,
];

// --- Cart Item (ChoiceGroup/ChoiceItem) validators ---
const choiceItemValidator = (prefix: string) => [
  body(`${prefix}.name`)
    .exists({ checkNull: true, checkFalsy: true })
    .withMessage("Choice item name is required")
    .isString()
    .withMessage("Choice item name must be a string"),
  body(`${prefix}.price`)
    .optional()
    .isFloat({ min: 0 })
    .withMessage("Choice item price must be a non-negative number"),
  body(`${prefix}.quantity`)
    .exists({ checkNull: true, checkFalsy: true })
    .withMessage("Choice item quantity is required")
    .isInt({ min: 1 })
    .withMessage("Choice item quantity must be at least 1"),
];

const choiceGroupValidator = (prefix: string) => [
  body(`${prefix}.name`)
    .exists({ checkNull: true, checkFalsy: true })
    .withMessage("Choice group name is required")
    .isString()
    .withMessage("Choice group name must be a string"),
  // body(`${prefix}.isRequired`)
  //   .optional()
  //   .isBoolean()
  //   .withMessage("Choice group isRequired must be a boolean"),
  body(`${prefix}.items`)
    .isArray({ min: 1 })
    .withMessage("Choice group items must be a non-empty array"),
  ...choiceItemValidator(`${prefix}.items.*`),
];

// --- Add to Cart Validator ---

export const validateAddToCart = [
  // body("outletId")
  //   .exists({ checkNull: true, checkFalsy: true })
  //   .withMessage("outletId is required")
  //   .isMongoId()
  //   .withMessage("outletId must be a valid ObjectId"),
  body("productId")
    .exists({ checkNull: true, checkFalsy: true })
    .withMessage("productId is required")
    .isMongoId()
    .withMessage("productId must be a valid ObjectId"),
  // body("name")
  //   .exists({ checkNull: true, checkFalsy: true })
  //   .withMessage("Product name is required")
  //   .isString()
  //   .withMessage("Product name must be a string"),
  // body("slug")
  //   .optional()
  //   .isString()
  //   .withMessage("Product slug must be a string"),
  // body("categoryId")
  //   .exists({ checkNull: true, checkFalsy: true })
  //   .withMessage("categoryId is required")
  //   .isMongoId()
  //   .withMessage("categoryId must be a valid ObjectId"),
  // body("images")
  //   .optional()
  //   .isArray()
  //   .withMessage("images must be an array of strings")
  //   .custom((arr) => arr.every((img: any) => typeof img === "string"))
  //   .withMessage("Each image must be a string"),
  // body("price")
  //   .exists({ checkNull: true, checkFalsy: true })
  //   .withMessage("Product price is required")
  //   .isFloat({ min: 0 })
  //   .withMessage("Product price must be a non-negative number"),
  // body("currency")
  //   .exists({ checkNull: true, checkFalsy: true })
  //   .withMessage("Currency is required")
  //   .isString()
  //   .withMessage("Currency must be a string")
  //   .isLength({ min: 2, max: 5 })
  //   .withMessage("Currency must be a valid code"),
  // body("discount")
  //   .optional()
  //   .isFloat({ min: 0 })
  //   .withMessage("Discount must be a non-negative number"),
  // body("productType")
  //   .exists({ checkNull: true, checkFalsy: true })
  //   .withMessage("productType is required")
  //   .isIn(["fixed", "on-demand"])
  //   .withMessage("productType must be 'fixed' or 'on-demand'"),
  body("quantity")
    .exists({ checkNull: true, checkFalsy: true })
    .withMessage("Quantity is required")
    .isInt({ min: 1 })
    .withMessage("Quantity must be at least 1"),
  // subtotal is calculated, not required from client
  body("variants")
    .optional()
    .isArray()
    .withMessage("variants must be an array"),
  ...choiceGroupValidator("variants.*"),
  body("options").optional().isArray().withMessage("options must be an array"),
  ...choiceGroupValidator("options.*"),
  // userId is usually from req.user, but allow for admin/edge
  body("userId")
    .optional()
    .isMongoId()
    .withMessage("userId must be a valid ObjectId"),
  checkErrors,
];

// --- Update Cart Item Validator ---
export const validateUpdateCartItem = [
  param("cartId")
    .exists({ checkNull: true, checkFalsy: true })
    .withMessage("cartId is required")
    .isMongoId()
    .withMessage("cartId must be a valid ObjectId"),
  param("itemId")
    .exists({ checkNull: true, checkFalsy: true })
    .withMessage("itemId is required")
    .isMongoId()
    .withMessage("itemId must be a valid ObjectId"),
  body("quantity")
    .optional()
    .isInt({ min: 1 })
    .withMessage("Quantity must be at least 1"),
  body("variants")
    .optional()
    .isArray()
    .withMessage("variants must be an array"),
  ...choiceGroupValidator("variants.*"),
  body("options").optional().isArray().withMessage("options must be an array"),
  ...choiceGroupValidator("options.*"),
  checkErrors,
];

// --- Remove Cart Item Validator ---
export const validateRemoveCartItem = [
  param("cartId")
    .exists({ checkNull: true, checkFalsy: true })
    .withMessage("cartId is required")
    .isMongoId()
    .withMessage("cartId must be a valid ObjectId"),
  param("itemId")
    .exists({ checkNull: true, checkFalsy: true })
    .withMessage("itemId is required")
    .isMongoId()
    .withMessage("itemId must be a valid ObjectId"),
  checkErrors,
];

// --- Clear Cart Validator ---
export const validateClearCart = [
  body("outletId")
    .optional()
    .isMongoId()
    .withMessage("outletId must be a valid ObjectId"),
  query("outletId")
    .optional()
    .isMongoId()
    .withMessage("outletId must be a valid ObjectId"),
  checkErrors,
];

// --- Get Active Cart Validator ---
export const validateGetActiveCart = [
  param("outletId")
    .exists({ checkNull: true, checkFalsy: true })
    .withMessage("outletId is required")
    .isMongoId()
    .withMessage("outletId must be a valid ObjectId"),
  checkErrors,
];

// --- Checkout Cart Validator ---
export const validateCheckoutCart = [
  body("email")
    .optional()
    .isEmail()
    .withMessage("Email must be a valid email address"),
  body("paymentMethod")
    .exists({ checkNull: true, checkFalsy: true })
    .withMessage("paymentMethod is required")
    .isString()
    .withMessage("paymentMethod must be a string")
    .isIn([
      // "cash",
      "online",
      "wallet",
    ])
    .withMessage("paymentMethod must be one of:, 'online', or 'wallet'"),
  body("paymentChannel")
    .if(body("paymentMethod").equals("online"))
    .exists({ checkNull: true, checkFalsy: true })
    .withMessage("paymentChannel is required when paymentMethod is 'online'")
    .isString()
    .withMessage("paymentChannel must be a string")
    .isIn(["card", "bank_transfer", "bank", "ussd"])
    .withMessage(
      "paymentChannel must be one of: 'card', 'bank_transfer', 'bank' or 'ussd'",
    ),
  body("deliveryType")
    .exists({ checkNull: true, checkFalsy: true })
    .withMessage("deliveryType is required")
    .isIn(["walk-in", "delivery"])
    .withMessage("deliveryType must be 'walk-in' or 'delivery'"),
  body("dropoff")
    .if(body("deliveryType").equals("delivery"))
    .exists({ checkNull: true, checkFalsy: true })
    .withMessage("dropoff is required for delivery")
    .isObject()
    .withMessage("dropoff must be an object"),
  body("tip")
    .optional()
    .isFloat({ min: 0 })
    .withMessage("tip must be a non-negative number"),
  checkErrors,
];

export const validateCheckoutEstimate = [
  body("paymentMethod")
    .exists({ checkNull: true, checkFalsy: true })
    .withMessage("paymentMethod is required")
    .isString()
    .withMessage("paymentMethod must be a string")
    .isIn([
      // "cash",
      "online",
      "wallet",
    ])
    .withMessage("paymentMethod must be one of:, 'online', or 'wallet'"),
  // body("paymentChannel")
  //   .if(body("paymentMethod").equals("online"))
  //   .exists({ checkNull: true, checkFalsy: true })
  //   .withMessage("paymentChannel is required when paymentMethod is 'online'")
  //   .isString()
  //   .withMessage("paymentChannel must be a string")
  //   .isIn(["card", "bank_transfer", "bank", "ussd"])
  //   .withMessage(
  //     "paymentChannel must be one of: 'card', 'bank_transfer', 'bank' or 'ussd'",
  //   ),
  body("deliveryType")
    .exists({ checkNull: true, checkFalsy: true })
    .withMessage("deliveryType is required")
    .isIn(["walk-in", "delivery"])
    .withMessage("deliveryType must be 'walk-in' or 'delivery'"),
  body("dropoff")
    .if(body("deliveryType").equals("delivery"))
    .exists({ checkNull: true, checkFalsy: true })
    .withMessage("dropoff is required for delivery")
    .isObject()
    .withMessage("dropoff must be an object"),
  body("tip")
    .optional()
    .isFloat({ min: 0 })
    .withMessage("tip must be a non-negative number"),
  checkErrors,
];
