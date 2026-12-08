import { Request, Response } from "express";
import respond from "../../utils/respond";
import AdvertService from "../../services/promos/advert.service";

const parseCoordinate = (value: unknown): number | undefined => {
  if (Array.isArray(value)) {
    value = value[0];
  }

  if (typeof value !== "string" || !value.trim()) {
    return undefined;
  }

  const parsed = parseFloat(value);
  return Number.isNaN(parsed) ? undefined : parsed;
};

export const getActiveAdverts = async (req: Request, res: Response) => {
  const lat = parseCoordinate(req.query.lat);
  const lng = parseCoordinate(req.query.lng);

  const hasValidCoordinates =
    typeof lat === "number" && typeof lng === "number";

  const adverts = await AdvertService.getActiveAdverts(
    hasValidCoordinates ? lat : undefined,
    hasValidCoordinates ? lng : undefined,
  );

  respond(res, 200, "Active promotions retrieved successfully", adverts);
};
