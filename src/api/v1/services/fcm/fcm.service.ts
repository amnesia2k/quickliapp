import { admin } from "@/db";
import {
  Message,
  TokenMessage,
} from "firebase-admin/lib/messaging/messaging-api";
import ENV from "../../constants/env.constant";
import { NODE_ENV } from "../../constants";
import logger from "../../utils/logger/logger.util";

class IFcmService {
  constructor() {}

  async send(message: TokenMessage) {
    try {
      //   const message = {
      //     token,
      //     notification: {
      //       title,
      //       body,
      //     },
      //     data,
      //   };

      if (!message.token) return;
      // console.log(message);
      const response = await admin.messaging().send(message);
      if (ENV.NODE_ENV === NODE_ENV.dev)
        logger.info("FCM message sent successfully:", response);
      return response;
    } catch (error) {
      logger.error("Error sending FCM message:", error);
      // throw error;
    }
  }

  //   async sendMessage(token: string, data: object, notification) {}
}

const FcmService = new IFcmService();
export default FcmService;
