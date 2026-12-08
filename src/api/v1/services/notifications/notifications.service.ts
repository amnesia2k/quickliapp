import notificationEmitter, {
  NotificationEvents,
} from "../../events/notifications/notifications.event";
import Notification, { INotification } from "../../models/Notification.model";
import mongoose, { Types } from "mongoose";

export interface CreateNotificationDto {
  receiverId: Types.ObjectId | string;
  receiverType: INotification["receiverType"] | string;
  activityType: INotification["activityType"];
  title: string;
  message: string;
  referenceId?: Types.ObjectId | string;
  reference?: string;
}

export interface UpdateNotificationDto {
  receiverId?: Types.ObjectId | string;
  receiverType?: INotification["receiverType"];
  activityType?: INotification["activityType"];
  title?: string;
  message?: string;
  referenceId?: Types.ObjectId | string;
  reference?: string;
  read?: boolean;
}

export class NotificationsServiceImpl {
  async createNotification(
    data: CreateNotificationDto,
  ): Promise<INotification> {
    return Notification.create(data);
  }

  async getNotificationById(id: string): Promise<INotification | null> {
    return Notification.findById(id);
  }

  /**
   * Get notifications with pagination
   * @param params
   */
  async getNotifications(params: {
    receiverId?: string;
    receiverType?: INotification["receiverType"];
    activityType?: INotification["activityType"];
    read?: boolean;
    page?: number;
    limit?: number;
    sort?: any;
  }) {
    const filter: any = {};

    if (params.receiverId) {
      filter.receiverId = new mongoose.Types.ObjectId(params.receiverId);
    }
    if (params.receiverType) {
      filter.receiverType = params.receiverType;
    }
    if (params.activityType) {
      filter.activityType = params.activityType;
    }
    if (typeof params.read === "boolean") {
      filter.read = params.read;
    }

    if (typeof params.sort === "string") {
      if (params.sort.toLowerCase() === "asc") {
        params.sort = { createdAt: 1 };
      } else if (params.sort.toLowerCase() === "desc") {
        params.sort = { createdAt: -1 };
      }
    }

    const sort = params.sort || { createdAt: -1 };
    const page = params.page ? Number(params.page) : 1;
    const limit = params.limit ? Number(params.limit) : 20;

    // Use aggregatePaginate for pagination, similar to order.service.ts
    const pipeline = Notification.aggregate([{ $match: filter }]);

    // @ts-expect-error: aggregatePaginate exists due to plugin
    const paginated = await Notification.aggregatePaginate(pipeline, {
      page,
      limit,
      sort,
    });

    return paginated;
  }

  async updateNotification(
    id: string,
    data: UpdateNotificationDto,
  ): Promise<INotification | null> {
    return Notification.findByIdAndUpdate(id, data, { new: true });
  }

  async deleteNotification(id: string): Promise<INotification | null> {
    return Notification.findByIdAndDelete(id);
  }

  /**
   * Mark a notification as read by ID
   * @param id Notification ID
   * @returns The updated notification document or null if not found
   */
  async markAsRead(id: string): Promise<INotification | null> {
    return Notification.findByIdAndUpdate(id, { read: true }, { new: true });
  }

  /**
   * Mark multiple notifications as read by IDs
   * @param ids Array of notification IDs
   * @returns The result of the update operation
   */
  async markManyAsRead(ids: string[]): Promise<{ modifiedCount: number }> {
    const result = await Notification.updateMany(
      { _id: { $in: ids } },
      { $set: { read: true } },
    );
    return { modifiedCount: result.modifiedCount ?? 0 };
  }

  /**
   * Emit/send a notification event to a user/device.
   * This just emits via notificationEmitter, as defined in notifications.event.ts
   * @param user An object containing at least _id and fcmToken of the recipient user
   * @param notification Notification data (without receiverId)
   * @param data Arbitrary extra data to include (optional)
   */
  async send(
    user: { _id: string; fcmToken: string; [key: string]: any },
    notification: Omit<CreateNotificationDto, "receiverId">,
    data?: { [key: string]: any },
  ): Promise<void> {
    notificationEmitter.emit(
      NotificationEvents.SEND_NOTIFICATION,
      user,
      notification,
      data || {},
    );
  }
}

const NotificationsService = new NotificationsServiceImpl();
export default NotificationsService;
