import { body, param, query } from "express-validator";
import { checkErrors } from ".";

// Validate fetching all orders for a business outlet
export const validateGetOrders = [
  param("businessId")
    .isString()
    .notEmpty()
    .withMessage("Business ID is required."),

  param("outletId").isString().notEmpty().withMessage("Outlet ID is required."),

  // Optional filters in query
  query("page")
    .optional()
    .isInt({ min: 1 })
    .withMessage("Page must be a positive integer."),

  query("limit")
    .optional()
    .isInt({ min: 1 })
    .withMessage("Limit must be a positive integer."),

  query("status").optional().isString().withMessage("Status must be a string."),

  query("sort").optional().isString().withMessage("Sort must be a string."),

  checkErrors,
];

// Validate getting a single order by orderId for a business outlet
export const validateGetOrderById = [
  param("businessId")
    .isString()
    .notEmpty()
    .withMessage("Business ID is required."),

  param("outletId").isString().notEmpty().withMessage("Outlet ID is required."),

  param("orderId").isString().notEmpty().withMessage("Order ID is required."),
  checkErrors,
];

// Validate updating an order (partial update)
export const validateUpdateOrder = [
  param("businessId")
    .isString()
    .notEmpty()
    .withMessage("Business ID is required."),

  param("outletId").isString().notEmpty().withMessage("Outlet ID is required."),

  param("orderId").isString().notEmpty().withMessage("Order ID is required."),

  // At least one valid body field must be present (optional fields)
  body().custom((value) => {
    if (!value || Object.keys(value).length === 0) {
      throw new Error("At least one field must be provided for update.");
    }
    return true;
  }),

  body("customer")
    .optional()
    .isObject()
    .withMessage("Customer must be an object."),

  body("customer.name")
    .optional()
    .isString()
    .withMessage("Customer name must be a string."),

  body("customer.phoneNumber")
    .optional()
    .isString()
    .withMessage("Customer phoneNumber must be a string."),

  body("businessId")
    .optional()
    .isString()
    .withMessage("Business ID must be a string."),

  body("outletId")
    .optional()
    .isString()
    .withMessage("Outlet ID must be a string."),

  body("deliveryType")
    .optional()
    .isIn(["walk-in", "delivery"])
    .withMessage("Delivery type must be either 'walk-in' or 'delivery'."),

  body("payment")
    .optional()
    .isObject()
    .withMessage("Payment must be an object."),

  body("payment.status")
    .optional()
    .isIn(["successful", "failed", "pending"])
    .withMessage("Payment status must be one of: successful, failed, pending."),

  body("payment.method")
    .optional()
    .isIn(["online", "cash"])
    .withMessage("Payment method must be one of: online, cash."),

  body("payment.amount")
    .optional()
    .isNumeric()
    .withMessage("Payment amount must be a number."),

  body("payment.currency")
    .optional()
    .isString()
    .withMessage("Payment currency must be a string."),

  body("transactionId")
    .optional()
    .isString()
    .withMessage("Transaction ID must be a string."),

  body("status").optional().isString().withMessage("Status must be a string."),

  body("items").optional().isArray().withMessage("Items must be an array."),

  body("total").optional().isNumeric().withMessage("Total must be a number."),

  checkErrors,
];

// Validate deleting (soft delete) an order for a business outlet
export const validateDeleteOrder = [
  param("businessId")
    .isString()
    .notEmpty()
    .withMessage("Business ID is required."),

  param("outletId").isString().notEmpty().withMessage("Outlet ID is required."),

  param("orderId").isString().notEmpty().withMessage("Order ID is required."),
  checkErrors,
];

// Validate updating the status of an order
export const validateUpdateOrderStatus = [
  //   param("businessId")
  //     .isString()
  //     .notEmpty()
  //     .withMessage("Business ID is required."),

  param("outletId").isString().notEmpty().withMessage("Outlet ID is required."),

  param("orderId").isString().notEmpty().withMessage("Order ID is required."),

  body("status")
    .exists()
    .withMessage("Status is required.")
    .isString()
    .withMessage("Status must be a string."),

  checkErrors,
];

export const validateCompleteOrder = [
  param("businessId")
    .isString()
    .notEmpty()
    .withMessage("Business ID is required."),

  param("outletId").isString().notEmpty().withMessage("Outlet ID is required."),

  param("orderId").isString().notEmpty().withMessage("Order ID is required."),

  body("code").exists().withMessage("Code is required."),

  checkErrors,
];

// Validate canceling an order
export const validateCancelOrder = [
  param("businessId")
    .isString()
    .notEmpty()
    .withMessage("Business ID is required."),

  param("outletId").isString().notEmpty().withMessage("Outlet ID is required."),

  param("orderId").isString().notEmpty().withMessage("Order ID is required."),

  body("cancelationReason")
    .exists()
    .withMessage("Cancelation reason is required.")
    .isString()
    .withMessage("Cancelation reason must be a string."),

  checkErrors,
];
