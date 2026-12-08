import { Router } from "express";
import { verifyVendorAuthToken } from "../middlewares/auth.middleware";
import {
  validateCreateTicket,
  validateSendMessage,
} from "../../utils/validators/support.validator";
import {
  createTicket,
  getAllOutletTickets,
  getTicketWithMessages,
  sendMessage,
  sendMessageToTicketByID,
} from "../controllers/business.outlet.support.controller";

const router = Router({ mergeParams: true });

router.use(verifyVendorAuthToken);

// Create new ticket
router.post("/tickets", validateCreateTicket, createTicket);

// router.post("/tickets/message", validateSendMessage, sendMessage);

// Get all outlet's tickets
router.get("/tickets", getAllOutletTickets);

// Get single ticket with conversation
router.get("/tickets/:ticketId/conversation", getTicketWithMessages);

// Send message to ticket
router.post(
  "/tickets/:ticketId/reply",
  validateSendMessage,
  sendMessageToTicketByID,
);

export default router;
