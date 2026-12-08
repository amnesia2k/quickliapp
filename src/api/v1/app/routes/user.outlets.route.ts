import { Router } from "express";
import { getUserOutlets } from "../controllers/user.outets.controller";
import {
  attachUserIfAuthenticated,
  verifyAuthToken,
} from "../middlewares/auth.middleware";

const router = Router();

// Public: Get all outlets (user-facing)
router.get("/", attachUserIfAuthenticated, getUserOutlets);

// authentications
router.use(verifyAuthToken);

import userOutletRatings from "./user.outlet.ratings.route";
router.use("/:outletId/ratings", userOutletRatings);

export default router;
