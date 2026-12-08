import { Request, Response } from "express";
import AdminDriverService from "../../services/admin/driver/admin.driver.service";
import respond from "../../utils/respond";

export const getDrivers = async (req: Request, res: Response) => {
  const params = {
    status: typeof req.query.status === "string" ? req.query.status : undefined,
    page: req.query.page ? parseInt(req.query.page as string, 10) : 1,
    limit: req.query.limit ? parseInt(req.query.limit as string, 10) : 20,
    search: typeof req.query.search === "string" ? req.query.search : undefined,
    location:
      typeof req.query.location === "string" ? req.query.location : undefined,
    dateJoined:
      typeof req.query.dateJoined === "string"
        ? req.query.dateJoined
        : undefined,
  };

  const data = await AdminDriverService.getDriversByStatus(params);

  respond(res, 200, "Drivers retrieved successfully", data);
};

export const getDriverById = async (req: Request, res: Response) => {
  const { driverId } = req.params;
  const driver = await AdminDriverService.getAdminDriverById(driverId);
  respond(res, 200, "Driver details retrieved successfully", driver);
};

export const getDriverReferralData = async (req: Request, res: Response) => {
  const { driverId } = req.params;
  const options = {
    page: Number(req.query.page) || 1,
    limit: Number(req.query.limit) || 5,
  };
  const data = await AdminDriverService.getDriverReferrals(driverId, options);
  respond(res, 200, "Driver referral data retrieved successfully", data);
};

export const getDriverRewardHistory = async (req: Request, res: Response) => {
  const { driverId } = req.params;
  const options = {
    page: Number(req.query.page) || 1,
    limit: Number(req.query.limit) || 5,
  };
  const data = await AdminDriverService.getDriverRewardHistory(
    driverId,
    options,
  );
  respond(res, 200, "Driver reward history retrieved successfully", data);
};

export const getDriverBadgeProgress = async (req: Request, res: Response) => {
  const { driverId } = req.params;
  const data = await AdminDriverService.getDriverBadgeProgress(driverId);
  respond(res, 200, "Driver badge progress retrieved successfully", data);
};

export const approveDriver = async (req: Request, res: Response) => {
  const { driverId } = req.params;

  const data = await AdminDriverService.approveDriver(driverId);

  respond(res, 200, "Driver approved successfully", data);
};

export const approveManyDrivers = async (req: Request, res: Response) => {
  const driverIds = req.body.driverIds;

  const data = await AdminDriverService.approveManyDrivers(driverIds);

  respond(res, 200, "Drivers approved successfully", data);
};

export const rejectDriver = async (req: Request, res: Response) => {
  const { driverId } = req.params;

  const data = await AdminDriverService.rejectDriver(driverId);

  respond(res, 200, "Driver rejected successfully", data);
};

export const toggleSuspendDriver = async (req: Request, res: Response) => {
  const { driverId } = req.params;
  const rawState = req.body.state as boolean;

  const data = await AdminDriverService.toggleSuspendDriver(driverId, rawState);

  respond(res, 200, "Driver suspension updated successfully", data);
};

export const getNearbyDrivers = async (req: Request, res: Response) => {
  const { lat, lng, radius, limit, page, search } = req.query;

  // Basic validation
  if (!lat || !lng) {
    return respond(res, 400, "Latitude and Longitude are required", null);
  }

  const data = await AdminDriverService.getNearbyDrivers({
    lat: Number(lat),
    lng: Number(lng),
    radiusInKm: radius ? Number(radius) : undefined,
    limit: limit ? Number(limit) : undefined,
    page: page ? Number(page) : undefined,
    search: search as string,
  });

  respond(res, 200, "Nearby drivers retrieved successfully", data);
};

export const updateDriverData = async (req: Request, res: Response) => {
  const { driverId } = req.params;
  const data = req.body;

  const updatedDriver = await AdminDriverService.updateDriverData(
    data,
    driverId,
  );

  respond(res, 200, "Driver data updated successfully", updatedDriver);
};
