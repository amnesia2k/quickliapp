import { Request } from "express";

/**
 * Normalize notification list query params.
 * Assumes validation already coerces types (e.g., toBoolean, toInt).
 */
export const buildNotificationListParams = (req: Request) => {
  const { activityType, read, page, limit, sort } = req.query as any;
  const params: any = {};

  if (activityType) params.activityType = activityType;

  if (read === "true" || read === true) {
    params.read = true;
  } else if (read === "false" || read === false) {
    params.read = false;
  }

  const pageNum = Number(page);
  if (!Number.isNaN(pageNum)) params.page = pageNum;

  const limitNum = Number(limit);
  if (!Number.isNaN(limitNum)) params.limit = limitNum;

  if (typeof sort === "string") {
    try {
      params.sort = JSON.parse(sort);
    } catch {
      params.sort = sort;
    }
  }

  return params;
};
