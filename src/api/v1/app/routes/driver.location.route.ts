import { Router } from "express";
import {
  updateDriverLocation,
  getDriverLocation,
  findNearbyDrivers,
} from "../controllers/drivers.location.controller";
import { verifyDriverAuthToken } from "../middlewares/auth.middleware";
import logger from "../../utils/logger/logger.util";

const router = Router({ mergeParams: true });

router.use("/", (req, res, next) => {
  const originalSend = res.send;
  res.send = function (body) {
    logger.info(
      "Driver Location Response:",
      req?.headers?.["authorization"] || "No Authorization",
      req.body,
      // body,
      req.headers,
    );
    return originalSend.call(this, body);
  };
  next();
});

// Update current driver location
router.post("/", updateDriverLocation);

// Get current driver location
router.get("/", getDriverLocation);

// Find nearby drivers by geo query
router.get("/nearby", findNearbyDrivers);

export default router;
