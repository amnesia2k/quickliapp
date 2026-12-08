import { Request, Response } from "express";
import OutletsService from "../../services/outlets/outlets.service";
import respond from "../../utils/respond";
import mongoose from "mongoose";

/**
 * Get all outlets (user-facing).
 * Optionally filter by businessId or other query params.
 * @route GET /api/v1/user/outlets
 */
export const getUserOutlets = async (req: Request, res: Response) => {
  const params: any = { ...req.query };
  if (typeof req.query.search === "string") {
    params.search = req.query.search;
  }
  if (req.user?._id) {
    params.userId = req.user._id;
  }
  if (
    params.businessId &&
    !mongoose.Types.ObjectId.isValid(params.businessId)
  ) {
    return respond(res, 400, "Invalid businessId");
  }
  try {
    const outlets = await OutletsService.getOutlets(params);
    respond(res, 200, "Outlets fetched successfully.", outlets);
  } catch (err: any) {
    respond(res, err.status || 400, err.message || "Failed to fetch outlets");
  }
};
