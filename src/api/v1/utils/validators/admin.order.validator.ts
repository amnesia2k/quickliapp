import { body, param, query } from "express-validator";
import { checkErrors } from ".";

/**
 * @desc Validate getting all orders by status
 * Example: GET /admins/orders/?status=awaiting&page=1&limit=10
 */
export const validateGetOrdersAdmin = [
  query("status")
    .optional()
    .isString()
    .withMessage("Order status must be a string")
    .isIn([
      "awaiting",
      "accepted",
      "ready",
      "picked-up",
      "in-transit",
      "completed",
      "canceled",
    ])
    .withMessage("Invalid order status"),

  query("page")
    .optional()
    .isInt({ min: 1 })
    .withMessage("Page must be a positive integer"),

  query("limit")
    .optional()
    .isInt({ min: 1, max: 1000 })
    .withMessage("Limit must be a positive integer"),

  checkErrors,
];

/**
 * @desc Validate getting order details by ID
 * Example: GET /admins/orders/order/:orderId
 */
export const validateGetOrderByIdAdmin = [
  param("orderId")
    .exists({ checkNull: true, checkFalsy: true })
    .withMessage("Order ID is required")
    .isMongoId()
    .withMessage("Order ID must be a valid Mongo ObjectId"),

  checkErrors,
];

export const validateGetDeliveryByIdAdmin = [
  param("orderId")
    .exists({ checkNull: true, checkFalsy: true })
    .withMessage("Order ID is required")
    .isMongoId()
    .withMessage("Order ID must be a valid Mongo ObjectId"),

  param("deliveryId")
    .exists({ checkNull: true, checkFalsy: true })
    .withMessage("Delivery ID is required")
    .isMongoId()
    .withMessage("Delivery ID must be a valid Mongo ObjectId"),

  checkErrors,
];

export const validateAssignRider = [
  param("orderId")
    .exists({ checkNull: true, checkFalsy: true })
    .withMessage("Order ID is required")
    .isMongoId()
    .withMessage("Order ID must be a valid Mongo ObjectId"),

  body("driverId")
    .exists({ checkNull: true, checkFalsy: true })
    .withMessage("Driver ID is required")
    .isMongoId()
    .withMessage("Driver ID must be a valid Mongo ObjectId"),

  checkErrors,
];

export const validateCancelOrderByAdmin = [
  param("orderId")
    .exists({ checkNull: true, checkFalsy: true })
    .withMessage("Order ID is required")
    .isMongoId()
    .withMessage("Order ID must be a valid Mongo ObjectId"),

  body("cancelationReason")
    .exists({ checkNull: true, checkFalsy: true })
    .withMessage("Cancelation reason is required")
    .isString()
    .withMessage("Cancelation reason must be a string"),

  checkErrors,
];

/**
 * @desc Validate getting order metrics
 * Example: GET /admins/orders/metrics
 */
export const validateGetOrderMetrics = [
  // (no params or body expected)
  checkErrors,
];

export const validateCompleteOrderByAdmin = [
  param("orderId")
    .exists({ checkNull: true, checkFalsy: true })
    .withMessage("Order ID is required")
    .isMongoId()
    .withMessage("Order ID must be a valid Mongo ObjectId"),

  body("code")
    .optional({ checkFalsy: true })
    .isString()
    .withMessage("Order code must be a string"),

  checkErrors,
];
