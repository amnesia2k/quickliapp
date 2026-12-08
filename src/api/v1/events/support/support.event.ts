import EventEmitter from "node:events";
import { ISupportTicket } from "../../models/SupportTicket.model";
import logger from "../../utils/logger/logger.util";
import SocketServer from "../../app/sockets";
import notificationEmitter, {
  NotificationEvents,
} from "../notifications/notifications.event";
import { ActivityTypeValues } from "../../models/Notification.model";
import Admin from "../../models/Admin.model";

class SupportEmitter extends EventEmitter {}
const supportEmitter = new SupportEmitter();

export enum SupportEvents {
  TICKET_CREATED = "TICKET_CREATED",
}

supportEmitter.on(
  SupportEvents.TICKET_CREATED,
  async (ticket: ISupportTicket) => {
    try {
      const admins = await Admin.find({
        // role: {
        //   $in: [
        //     "super-admin",
        //     "admin",
        //     "support:manager",
        //     "operations:manager",
        //   ],
        // },
        status: "active",
      }).select("_id fcmToken");

      const data = {
        event: "support/new_ticket",
        data: JSON.stringify(ticket),
      };

      // Socket broadcast to the admins room directly
      SocketServer.instance.io
        .to("admins:broadcast")
        .emit("support/new_ticket", data);

      // Former implementation: looping through admins for socket emits and system notifications
      for (const admin of admins) {
        if (!admin) continue;

        // Socket broadcast
        // SocketServer.instance.io.sockets
        //   .to(`user:${admin._id}`)
        //   .emit("support/new_ticket", data);

        // System notification
        notificationEmitter.emit(NotificationEvents.SEND_NOTIFICATION, {
          user: {
            _id: String(admin._id),
            role: "admin",
            fcmToken: admin.fcmToken || "",
          },
          notification: {
            title: "New Support Ticket",
            message: `A new support ticket regarding "${
              ticket.subject || ticket.category
            }" has been created.`,
            activityType: ActivityTypeValues.Support,
            referenceId: String(ticket._id),
          },
          data,
        });
      }
    } catch (error) {
      logger.error("Failed to process TICKET_CREATED event", error);
    }
  },
);

export default supportEmitter;
