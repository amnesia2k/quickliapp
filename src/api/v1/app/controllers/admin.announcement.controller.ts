import { Request, Response } from "express";
import AdminAnnouncementService from "../../services/admin/announcements/admin.announcement.service";
import respond from "../../utils/respond";

export const broadcastAnnouncement = async (req: Request, res: Response) => {
  const data = req.body;

  const result = await AdminAnnouncementService.broadcast(data);

  respond(res, 200, "Announcement broadcasted successfully", result);
};

export const getLocations = async (req: Request, res: Response) => {
  const { search, scope, page, limit } = req.query;

  const result = await AdminAnnouncementService.getLocations({
    search: search as string | undefined,
    scope: (scope as "address" | "city" | "state" | "country") || "city",
    page: page as unknown as number,
    limit: limit as unknown as number,
  });

  respond(res, 200, "Locations retrieved successfully", result);
};
