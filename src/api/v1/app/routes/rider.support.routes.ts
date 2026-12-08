import { Router } from "express";
import {
  createTicket,
  sendMessageToTicketByID,
  getAllRiderTickets,
  getTicketWithMessages,
  sendMessage,
} from "../../app/controllers/rider.support.controller";
import { verifyDriverAuthToken } from "../middlewares/auth.middleware";
import {
  validateCreateTicket,
  validateSendMessage,
} from "../../utils/validators/support.validator";

const router = Router();

router.use(verifyDriverAuthToken);

// Create new ticket
router.post("/tickets", validateCreateTicket, createTicket);

//send message
router.post("/tickets/message", validateSendMessage, sendMessage);

// Get all rider's tickets
router.get("/tickets", getAllRiderTickets);

// Get single ticket with conversation
router.get("/tickets/:ticketId/conversation", getTicketWithMessages);

// Send message to ticket
router.post(
  "/tickets/:ticketId/reply",
  validateSendMessage,
  sendMessageToTicketByID,
);

export default router;
