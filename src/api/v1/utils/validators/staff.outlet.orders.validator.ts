import { body, param, query } from "express-validator";
import { checkErrors } from ".";

/**
 * STAFF: List all orders for your assigned outlet.
 * Request params: (none required, outletId/businessId taken from req.user)
 * Query: page, limit, status, sort (all optional)
 */
export const validateGetOrders = [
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

/**
 * STAFF: Retrieve a single order by ID for your outlet.
 * @param orderId
 */
export const validateGetOrderById = [
  param("orderId").isString().notEmpty().withMessage("Order ID is required."),
  checkErrors,
];

/**
 * STAFF: Update the status of an order.
 * PATCH /orders/:orderId/status
 * @body { status: string }
 */
export const validateUpdateOrderStatus = [
  // param("orderId").isString().notEmpty().withMessage("Order ID is required."),
  body("status")
    .exists()
    .withMessage("Status is required.")
    .isString()
    .withMessage("Status must be a string."),
  checkErrors,
];

export const validateCompleteOrder = [
  // param("orderId").isString().notEmpty().withMessage("Order ID is required."),
  body("code").exists().withMessage("Code is required."),
  checkErrors,
];

/**
 * STAFF: Cancel an order for your outlet.
 * PATCH /orders/:orderId/cancel
 * @body { cancelationReason: string }
 */
export const validateCancelOrder = [
  // param("orderId").isString().notEmpty().withMessage("Order ID is required."),
  body("cancelationReason")
    .exists()
    .withMessage("Cancelation reason is required.")
    .isString()
    .withMessage("Cancelation reason must be a string."),

  checkErrors,
];
