import { Request, Response } from "express";
import deliveryChatService from "../../services/chat/chat.service";
import respond from "../../utils/respond";

export const sendMessage = async (req: Request, res: Response) => {
  const { deliveryId } = req.params;
  const { message } = req.body;
  const senderId = req.user._id;

  const senderType = "rider";

  const newMessage = await deliveryChatService.sendMessage({
    deliveryId,
    senderId,
    senderType,
    message,
  });

  respond(res, 200, "Message sent successfully", {
    message: newMessage,
    deliveryId,
  });
};

export const markSingleMessageAsSeen = async (req: Request, res: Response) => {
  const { messageId } = req.params;
  const senderId = req.user._id;

  const seenMessage = await deliveryChatService.markMessageAsSeen(
    messageId,
    senderId,
  );

  respond(res, 200, "Message marked as seen", seenMessage);
};

export const getDeliveryMessages = async (req: Request, res: Response) => {
  const { deliveryId } = req.params;
  const senderId = req.user._id;
  const senderType = "rider";

  const { page, limit } = req.query;

  const messages = await deliveryChatService.getDeliveryMessages({
    deliveryId,
    senderId,
    senderType,
    page: page ? Number(page) : 1,
    limit: limit ? Number(limit) : 50,
  });

  respond(res, 200, "Messages retrieved successfully", messages);
};
