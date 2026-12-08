import { Request, Response } from "express";
import DriverLocationService from "../../services/drivers/drivers.location.service";
import respond from "../../utils/respond";

/**
 * Update the location for a driver
 * @route POST /api/v1/drivers/location
 */
export const updateDriverLocation = async (req: Request, res: Response) => {
  const driverId = req.user?._id;
  const location = req.body;

  if (!location.lat || !location.lng) {
    return respond(res, 400, "Latitude and Longitude are required.");
  }

  await DriverLocationService.updateLocation(driverId, location);
  respond(res, 200, "Driver location updated successfully.");
};

/**
 * Get the driver's latest location
 * @route GET /api/v1/drivers/location
 */
export const getDriverLocation = async (req: Request, res: Response) => {
  const driverId = req.user?._id;

  const location = await DriverLocationService.getLocation(driverId);

  if (!location) {
    return respond(res, 404, "No location found for driver.");
  }

  respond(res, 200, "Driver location fetched successfully.", location);
};

/**
 * Get a list of nearby drivers given a location and radius
 * @route GET /api/v1/drivers/location/nearby
 * @query lat, lng, radiusMeters
 */
export const findNearbyDrivers = async (req: Request, res: Response) => {
  const { lat, lng, radiusMeters } = req.query;

  if (
    !lat ||
    !lng ||
    !radiusMeters ||
    isNaN(Number(lat)) ||
    isNaN(Number(lng)) ||
    isNaN(Number(radiusMeters))
  ) {
    return respond(
      res,
      400,
      "lat, lng, and radiusMeters (all numbers) are required.",
    );
  }

  const results = await DriverLocationService.findNearbyDrivers(
    Number(lat),
    Number(lng),
    Number(radiusMeters),
  );

  respond(res, 200, "Nearby drivers fetched successfully.", results);
};
