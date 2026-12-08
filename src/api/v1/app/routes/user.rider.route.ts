import { Router } from "express";
import { verifyAuthToken } from "../middlewares/auth.middleware";

const router = Router();

// authentications
router.use(verifyAuthToken);

import userRiderRatings from "./user.rider.ratings.route";
router.use("/:driverId/ratings", userRiderRatings);

export default router;
