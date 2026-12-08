import { Request, Response } from "express";
import respond from "../../utils/respond";
import SettingsService from "../../services/settings/settings.service";
import activityEvents, {
  AdminEvents,
} from "../../events/activities/activities.events";
import { getUserIpAddress } from "../../utils";

export const getSettings = async (_req: Request, res: Response) => {
  const settings = await SettingsService.getSettings();
  respond(res, 200, "Settings retrieved successfully", settings);
};

export const getGeneralSettings = async (_req: Request, res: Response) => {
  const settings = await SettingsService.getGeneralSettings();
  respond(res, 200, "General settings retrieved successfully", settings);
};

export const getPromotionSettings = async (_req: Request, res: Response) => {
  const settings = await SettingsService.getPromotionSettings();
  respond(res, 200, "Promotion settings retrieved successfully", settings);
};

export const updateSettings = async (req: Request, res: Response) => {
  const adminId = (req as any)?.user?._id;
  const updated = await SettingsService.updateSettings(req.body, adminId);

  if (adminId) {
    activityEvents.emit(AdminEvents.SETTINGS_UPDATED, {
      adminId,
      changes: req.body,
      ip: getUserIpAddress(req),
      userAgent: req.headers["user-agent"],
    });
  }

  respond(res, 200, "Settings updated successfully", updated);
};

export const updateGeneralSettings = async (req: Request, res: Response) => {
  const adminId = (req as any)?.user?._id;
  const updated = await SettingsService.updateGeneralSettings(
    req.body,
    adminId,
  );

  if (adminId) {
    activityEvents.emit(AdminEvents.GENERAL_SETTINGS_UPDATED, {
      adminId,
      changes: req.body,
      ip: getUserIpAddress(req),
      userAgent: req.headers["user-agent"],
    });
  }

  respond(res, 200, "General settings updated successfully", updated);
};

export const updatePromotionSettings = async (req: Request, res: Response) => {
  const adminId = (req as any)?.user?._id;
  const updated = await SettingsService.updatePromotionSettings(
    req.body,
    adminId,
  );

  if (adminId) {
    activityEvents.emit(AdminEvents.PROMOTION_SETTINGS_UPDATED, {
      adminId,
      changes: req.body,
      ip: getUserIpAddress(req),
      userAgent: req.headers["user-agent"],
    });
  }

  respond(res, 200, "Promotion settings updated successfully", updated);
};

export const deleteAllSettings = async (_req: Request, res: Response) => {
  await SettingsService.deleteAllSettings();
  respond(res, 200, "All settings deleted successfully", null);
};
