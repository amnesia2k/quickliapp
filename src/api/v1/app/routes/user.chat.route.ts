import { Router } from "express";
import {
  sendMessage,
  getDeliveryMessages,
  markSingleMessageAsSeen,
} from "../../app/controllers/user.chat.controller";
import { verifyAuthToken } from "../middlewares/auth.middleware";
import {
  validateSendChatMessage,
  validateGetChatMessages,
  validateMarkMessageAsSeen,
} from "../../utils/validators/chat.validator";

const router = Router();

router.use(verifyAuthToken);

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
