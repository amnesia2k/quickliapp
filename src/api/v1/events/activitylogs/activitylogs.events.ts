import EventEmitter from "events";
import { ActivityLogsService } from "@/api/v1/services/activitylogs/activitylogs.service";

class ActivityLogEmitter extends EventEmitter {}

export const activityLogEvents = new ActivityLogEmitter();

export enum ActivityLogEventTypes {
  LOG_ACTIVITY = "LOG_ACTIVITY",
}

/**
 * Listen for generic activity log events.
 */
activityLogEvents.on(
  ActivityLogEventTypes.LOG_ACTIVITY,
  async (data: {
    userId: string;
    userType: "user" | "driver" | "vendor" | "admin";
    title: string;
    description?: string;
    event: string;
    metadata?: any;
    ip?: string;
    userAgent?: string;
  }) => {
    await ActivityLogsService.logActivity(data);
  },
);
