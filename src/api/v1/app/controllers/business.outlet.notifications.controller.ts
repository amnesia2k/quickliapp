import { Request, Response } from "express";
import NotificationsService from "../../services/notifications/notifications.service";
import respond from "../../utils/respond";
import { buildNotificationListParams } from "../../utils/notifications/notifications.params.util";

export const getOutletNotifications = async (req: Request, res: Response) => {
  const outletId = req.params.outletId;
  const notifications = await NotificationsService.getNotifications({
    ...buildNotificationListParams(req),
    receiverId: outletId,
    receiverType: "outlet",
  });

  respond(res, 200, "Notifications retrieved successfully", notifications);
};

export const markOutletNotificationsAsRead = async (
  req: Request,
  res: Response,
) => {
  const { ids } = req.body;
  const result = await NotificationsService.markManyAsRead(ids);
  respond(res, 200, "Notifications marked as read", result);
};
