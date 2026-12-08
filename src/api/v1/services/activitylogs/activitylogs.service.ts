import { ActivityLog, IActivityLog } from "@/api/v1/models/ActivityLog.model";
import logger from "@/api/v1/utils/logger/logger.util";

export class ActivityLogsService {
  /**
   * Log a new activity for any entity.
   */
  static async logActivity(data: {
    userId: string;
    userType: "user" | "driver" | "vendor" | "admin";
    title: string;
    description?: string;
    event: string;
    metadata?: any;
    ip?: string;
    userAgent?: string;
  }): Promise<IActivityLog | null> {
    try {
      return await ActivityLog.create(data);
    } catch (error) {
      logger.error(`Error logging activity: ${(error as Error).message}`);
      return null;
    }
  }
}
