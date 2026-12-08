import { Request, Response } from "express";
import NotificationsService from "../../services/notifications/notifications.service";
import respond from "../../utils/respond";
import { buildNotificationListParams } from "../../utils/notifications/notifications.params.util";

export const getDriverNotifications = async (req: Request, res: Response) => {
  const notifications = await NotificationsService.getNotifications({
    ...buildNotificationListParams(req),
    receiverId: req.user._id,
    receiverType: "driver",
  });

  respond(res, 200, "Notifications retrieved successfully", notifications);
};

export const markDriverNotificationsAsRead = async (
  req: Request,
  res: Response,
) => {
  const { ids } = req.body;
  const result = await NotificationsService.markManyAsRead(ids);
  respond(res, 200, "Notifications marked as read", result);
};
