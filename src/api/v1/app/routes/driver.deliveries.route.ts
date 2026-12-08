import { Router } from "express";
import {
  getDriverDeliveries,
  driverStartRide,
  driverParcelPickup,
  driverParcelDropoff,
  driverCancelRide,
  checkValidateDelivery,
  getDriverDeliveryById,
} from "../controllers/driver.deliveries.controllers";
import { verifyDriverAuthToken } from "../middlewares/auth.middleware";

const router = Router();

// Get all deliveries assigned to logged in driver
router.get("/", getDriverDeliveries);

import rideRequests from "./driver.deliveries.requests.route";
router.use("/requests", rideRequests);

router.get("/:id", getDriverDeliveryById);

// Actions on a specific delivery (use param :id)
router.use("/:id", checkValidateDelivery);

router.patch("/:id/start-ride", driverStartRide);
router.patch("/:id/pickup", driverParcelPickup);
router.patch("/:id/dropoff", driverParcelDropoff);
router.patch("/:id/cancel", driverCancelRide);

export default router;
