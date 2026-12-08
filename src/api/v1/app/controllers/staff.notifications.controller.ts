import { Request, Response } from "express";
import NotificationsService from "../../services/notifications/notifications.service";
import respond from "../../utils/respond";
import { buildNotificationListParams } from "../../utils/notifications/notifications.params.util";

export const getStaffOutletNotifications = async (
  req: Request,
  res: Response,
) => {
  const outletId = req.user?.outletId;
  if (!outletId) {
    return respond(res, 400, "You are not assigned to any outlet");
  }

  const notifications = await NotificationsService.getNotifications({
    ...buildNotificationListParams(req),
    receiverId: outletId,
    receiverType: "outlet",
  });

  respond(res, 200, "Notifications retrieved successfully", notifications);
};

export const markStaffOutletNotificationsAsRead = async (
  req: Request,
  res: Response,
) => {
  const outletId = req.user?.outletId;
  if (!outletId) {
    return respond(res, 400, "You are not assigned to any outlet");
  }

  const { ids } = req.body;
  const result = await NotificationsService.markManyAsRead(ids);
  respond(res, 200, "Notifications marked as read", result);
};
