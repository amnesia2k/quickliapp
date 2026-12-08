import { body, param, query } from "express-validator";
import { checkErrors } from ".";

// Create ticket (user/outlet)
export const validateCreateTicket = [
  body("category")
    .exists()
    .withMessage("Category is required.")
    .isString()
    .notEmpty()
    .withMessage("Category cannot be empty.")
    .isIn(["payout", "order", "delivery", "account", "other"])
    .withMessage("Invalid category value."),

  body("subject")
    .exists()
    .withMessage("Subject is required.")
    .isString()
    .notEmpty()
    .withMessage("Subject cannot be empty."),

  body("description")
    .optional()
    .isString()
    .withMessage("Description must be a string."),

  body("priority")
    .optional()
    .isIn(["low", "medium", "high"])
    .withMessage("Priority must be one of: low, medium, or high."),

  checkErrors,
];

// Send message to ticket
export const validateSendMessage = [
  body("message")
    .exists({ checkFalsy: true })
    .withMessage("Message is required.")
    .isString()
    .withMessage("Message must be a string.")
    .trim()
    .isLength({ min: 1 })
    .withMessage("Message cannot be empty."),
  checkErrors,
];

// Get ticket by ID (user)
export const validateGetTicketById = [
  param("ticketId")
    .exists()
    .withMessage("Ticket ID is required.")
    .isString()
    .notEmpty()
    .withMessage("Ticket ID cannot be empty."),
  checkErrors,
];

// Admin: Get all tickets with filters
export const validateGetAllTickets = [
  query("status")
    .optional()
    .isIn(["open", "in_progress", "resolved", "closed"])
    .withMessage("Invalid status value."),
  query("category")
    .optional()
    .isIn(["payout", "order", "delivery", "account", "other"])
    .withMessage("Invalid category value."),
  query("senderType")
    .optional()
    .isIn(["user", "rider", "outlet", "admin", "customer"])
    .withMessage("Invalid sender type."),
  checkErrors,
];

// Admin: Update ticket
export const validateUpdateTicket = [
  param("ticketId")
    .exists()
    .withMessage("Ticket ID is required.")
    .isString()
    .notEmpty()
    .withMessage("Ticket ID cannot be empty."),

  body("status")
    .optional()
    .isIn(["open", "in_progress", "resolved", "closed"])
    .withMessage("Invalid status value."),

  body("priority")
    .optional()
    .isIn(["low", "medium", "high"])
    .withMessage("Priority must be one of: low, medium, or high."),

  body("category")
    .optional()
    .isIn(["payout", "order", "delivery", "account", "other"])
    .withMessage("Invalid category value."),

  body("subject")
    .optional()
    .isString()
    .notEmpty()
    .withMessage("Subject cannot be empty."),

  body("description")
    .optional()
    .isString()
    .withMessage("Description must be a string."),

  checkErrors,
];
