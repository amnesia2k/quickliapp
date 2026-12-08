import { Request, Response } from "express";
import respond from "../../utils/respond";
import AdminActivityLogService from "../../services/admin/activitylog/admin.activitylog.service";

export const getActivityLogs = async (req: Request, res: Response) => {
  const { page, limit, search, role, from, to, userType, userId } =
    req.query as Record<string, string>;

  const params = {
    page: page ? parseInt(page, 10) : undefined,
    limit: limit ? parseInt(limit, 10) : undefined,
    search,
    role,
    from,
    to,
    userType,
    userId,
  };

  const logs = await AdminActivityLogService.listActivityLogs(params);

  respond(res, 200, "Activity logs retrieved successfully", logs);
};

export const getActivityLogDetails = async (req: Request, res: Response) => {
  const { id } = req.params;
  const details = await AdminActivityLogService.getActivityLogDetails(id);
  respond(res, 200, "Activity log details retrieved successfully", details);
};
