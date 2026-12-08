import { NextFunction, Request, Response } from "express";
import DeliveryService from "../../services/delivery/delivery.service";
import DriverService from "../../services/drivers/drivers.service";
import respond from "../../utils/respond";
import logger from "../../utils/logger/logger.util";

/**
 * Get all deliveries assigned to logged in driver
 */
export const getDriverDeliveries = async (req: any, res: Response) => {
  const driverId = req.user._id;
  const deliveries = await DeliveryService.getAll(driverId, req.query);
  respond(res, 200, "Deliveries fetched successfully", deliveries);
};

/**
 * Get all deliveries assigned to logged in driver
 */
export const getDriverDeliveryById = async (req: any, res: Response) => {
  const delivery = await DeliveryService.getByIdExtended(req.params.id);
  if (!delivery) return respond(res, 404, "Delivery not found");
  respond(res, 200, "Deliveries fetched successfully", delivery);
};

// /**
//  * Get the current (not delivered, not cancelled) delivery for the logged in driver
//  */
// export const getDriverOnRideDelivery = async (req: any, res: Response) => {
//   const driverId = req.user?.id;
//   if (!driverId) return respond(res, 401, "Unauthorized");
//   const delivery = await DeliveryService.getOnRideForDriver(driverId);
//   if (!delivery) return respond(res, 404, "No active delivery found for driver");
//   respond(res, 200, "Current delivery fetched successfully", delivery);
// };

/**
 * Middleware to validate and attach delivery by ID to req.delivery
 */
export const checkValidateDelivery = async (
  req: any,
  res: Response,
  next: NextFunction,
) => {
  const id = req.params.id;

  if (!id) return respond(res, 400, "Deliver ID is required");

  const delivery = await DeliveryService.validateDeliveryOperation(id);

  // if (!delivery) return respond(res, 404, "Delivery not found!");

  req.delivery = delivery;

  next();
};

/**
 * Mark ride as started.
 */
export const driverStartRide = async (req: any, res: Response) => {
  const delivery = req.delivery;
  const { message, delivery: resultDelivery } =
    await DeliveryService.driverRideStart(delivery);
  respond(res, 200, message, resultDelivery);
};

/**
 * Mark parcel as picked up
 */
export const driverParcelPickup = async (req: any, res: Response) => {
  logger.info(req.body);
  const delivery = req.delivery;
  const driver = await DriverService.getUserById(req.user?.id);
  const { message, delivery: resultDelivery } =
    await DeliveryService.driverParcelPickup({
      delivery,
      driver,
      location: {
        lat: req.body?.lat,
        lng: req.body?.lng,
      },
    });
  respond(res, 200, message, resultDelivery);
};

/**
 * Mark parcel as delivered
 */
export const driverParcelDropoff = async (req: any, res: Response) => {
  const { code } = req.body;
  const delivery = req.delivery;
  const driver = await DriverService.getUserById(req.user?.id);
  const { message, delivery: resultDelivery } =
    await DeliveryService.driverParcelDropoff({ delivery, driver, code });
  respond(res, 200, message, resultDelivery);
};

/**
 * Cancel the delivery (driver initiated)
 */
export const driverCancelRide = async (req: any, res: Response) => {
  const delivery = req.delivery;
  const driver = await DriverService.getUserById(req.user?.id);
  const { message, delivery: resultDelivery } =
    await DeliveryService.cancelRide({ delivery, driver });
  respond(res, 200, message, resultDelivery);
};
