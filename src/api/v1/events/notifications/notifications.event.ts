import EventEmitter from "node:events";
import { IUser } from "../../models/User.model";
import NotificationsService, {
  CreateNotificationDto,
} from "../../services/notifications/notifications.service";
import FcmService from "../../services/fcm/fcm.service";
import logger from "../../utils/logger/logger.util";

export enum NotificationEvents {
  SEND_NOTIFICATION = "SEND_NOTIFICATION",
}

class NotificationEmitter extends EventEmitter {}
const notificationEmitter = new NotificationEmitter();

notificationEmitter.on(
  NotificationEvents.SEND_NOTIFICATION,
  async ({
    user,
    notification,
    data,
    options = { inApp: true },
  }: {
    user: { _id: string; role: string; fcmToken: string; [key: string]: any };
    notification: Omit<CreateNotificationDto, "receiverId">;
    data: { [key: string]: any };
    options?: {
      inApp: boolean;
    };
  }) => {
    if (options.inApp) {
      await NotificationsService.createNotification({
        ...notification,
        receiverType: user.role ?? notification?.receiverType ?? "user",
        receiverId: user._id,
      });
    }

    const token = user?.fcmToken;
    if (!token) return logger.error("FCM token not available for this user");
    try {
      await FcmService.send({
        token,
        notification: {
          title: notification.title,
          body: notification.message,
        },
        data: data ? data : {},
      });
    } catch (e) {}
  },
);

export default notificationEmitter;
