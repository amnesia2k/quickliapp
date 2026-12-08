import { Router } from "express";
import { verifyStaffAuthToken } from "../middlewares/auth.middleware";
import {
  validateCreateTicket,
  validateSendMessage,
} from "../../utils/validators/support.validator";
import {
  createTicket,
  getAllOutletTickets,
  getTicketWithMessages,
  sendMessageToTicketByID,
} from "../controllers/staff.outlet.support.controller";
import { authorize } from "../middlewares/authorize";
import { PERMISSIONS } from "@/api/v1/utils/permissions";

const router = Router({ mergeParams: true });

router.use(verifyStaffAuthToken);

// router.post("/tickets/message", validateSendMessage, sendMessage);

router.use(authorize([PERMISSIONS.view.support]));

// Get all outlet's tickets (view)
router.get("/tickets", getAllOutletTickets);

// Get single ticket with conversation (view)
router.get("/tickets/:ticketId/conversation", getTicketWithMessages);

router.use(authorize([PERMISSIONS.manage.support]));

// Create new ticket (manage)
router.post("/tickets", validateCreateTicket, createTicket);

// Send message to ticket (manage)
router.post(
  "/tickets/:ticketId/reply",
  validateSendMessage,
  sendMessageToTicketByID,
);

export default router;
