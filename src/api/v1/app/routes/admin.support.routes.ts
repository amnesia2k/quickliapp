import { Router } from "express";
import {
  getAllTickets,
  getTicketById,
  getTicketMessages,
  replyToTicket,
  updateTicket,
} from "../controllers/admin.support.controller";
import {
  validateSendMessage,
  validateUpdateTicket,
} from "../../utils/validators/support.validator";
import { PERMISSIONS } from "../../utils/permissions";
import authorizeAdmin from "../middlewares/authorize.admin";

const router = Router({ mergeParams: true });

// Get all tickets-> /tickets?page=1&limit=20&senderType=user&status=open&sort[createdAt]=-1
router.get(
  "/tickets",
  authorizeAdmin([PERMISSIONS.view.support]),
  getAllTickets,
);

// Get single ticket details.
router.get(
  "/tickets/:ticketId",
  authorizeAdmin([PERMISSIONS.view.support]),
  getTicketById,
);

// Get all conversation for a ticket
router.get(
  "/tickets/:ticketId/conversation",
  authorizeAdmin([PERMISSIONS.view.support]),
  getTicketMessages,
);

// Reply to ticket
router.post(
  "/tickets/:ticketId/reply",
  authorizeAdmin([PERMISSIONS.manage.support]),
  validateSendMessage,
  replyToTicket,
);

// Update ticket details
router.patch(
  "/tickets/:ticketId",
  authorizeAdmin([PERMISSIONS.manage.support]),
  validateUpdateTicket,
  updateTicket,
);

export default router;
