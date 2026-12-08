import { Router } from "express";
import {
  sendMessage,
  getDeliveryMessages,
  markSingleMessageAsSeen,
} from "../../app/controllers/rider.chat.controller";
import { verifyDriverAuthToken } from "../middlewares/auth.middleware";
import {
  validateSendChatMessage,
  validateMarkMessageAsSeen,
  validateGetChatMessages,
} from "../../utils/validators/chat.validator";

const router = Router();

// Get messages for a specific delivery
router.get(
  "/:deliveryId/messages",
  validateGetChatMessages,
  getDeliveryMessages,
);

//mark as seen
router.patch(
  "/:messageId/messages",
  validateMarkMessageAsSeen,
  markSingleMessageAsSeen,
);

// Send a message to a delivery chat
router.post("/:deliveryId/messages", validateSendChatMessage, sendMessage);

export default router;
