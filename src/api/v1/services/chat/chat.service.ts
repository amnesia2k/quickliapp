import DeliveryMessage, {
  IDeliveryMessage,
} from "../../models/DeliveryChat.model";
import mongoose from "mongoose";
import { CustomError } from "../../utils";
import { BaseServiceModel } from "../../utils/base";

type SenderType = "user" | "rider";

interface SendMessageData {
  deliveryId: string;
  senderId: string;
  senderType: SenderType;
  message: string;
}

interface GetMessagesDto {
  deliveryId: string;
  senderId: string;
  senderType: SenderType;
  page?: number;
  limit?: number;
  sort?: any;
}

class DeliveryChat extends BaseServiceModel<IDeliveryMessage> {
  static Model = DeliveryMessage;

  //send a message as a rider or user
  async sendMessage(data: SendMessageData): Promise<IDeliveryMessage> {
    const { deliveryId, senderId, senderType, message } = data;

    const trimMessage = message?.trim();
    if (!trimMessage) {
      throw new CustomError("Message cannot be empty", 400);
    }

    const deliveryMessage = await DeliveryMessage.create({
      senderId,
      deliveryId: new mongoose.Types.ObjectId(deliveryId),
      senderType,
      message: trimMessage,
      seen: false,
    });

    return deliveryMessage;
  }

  async markMessageAsSeen(messageId: string, senderId: string) {
    if (!mongoose.Types.ObjectId.isValid(messageId)) {
      throw new CustomError("Invalid message ID", 400);
    }

    const message = await DeliveryMessage.findById(messageId);
    if (!message) throw new CustomError("Message not found", 404);

    if (message.senderId.toString() === senderId.toString()) {
      throw new CustomError("You cannot mark your own message as seen", 403);
    }

    message.seen = true;
    await message.save();

    return message;
  }

  //get the message by deliveryID
  async getDeliveryMessages(params: GetMessagesDto) {
    const { deliveryId, page = 1, limit = 50, sort = -1 } = params;

    const skip = (page - 1) * limit;

    const messages = await this.model.aggregate([
      { $match: { deliveryId } },
      { $sort: { createdAt: sort } },
      { $skip: skip },
      { $limit: limit },
    ]);

    return messages;
  }
}

const deliveryChat = new DeliveryChat();
export default deliveryChat;
