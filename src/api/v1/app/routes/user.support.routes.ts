import { Router } from "express";
import {
  createTicket,
  sendMessageToTicketByID,
  getAllUserTickets,
  getTicketWithMessages,
  sendMessage,
} from "../../app/controllers/user.support.controller";
import { verifyAuthToken } from "../middlewares/auth.middleware";
import {
  validateCreateTicket,
  validateSendMessage,
} from "../../utils/validators/support.validator";

const router = Router();

router.use(verifyAuthToken);

// Create new ticket
router.post("/tickets", validateCreateTicket, createTicket);

//send message
router.post("/tickets/message", validateSendMessage, sendMessage);

// Get all user's tickets
router.get("/tickets", getAllUserTickets);

// Get single ticket with conversation
router.get("/tickets/:ticketId/conversation", getTicketWithMessages);

// Send message to ticket
router.post(
  "/tickets/:ticketId/reply",
  validateSendMessage,
  sendMessageToTicketByID,
);

export default router;
