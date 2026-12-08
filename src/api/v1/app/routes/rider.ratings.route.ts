import { Router } from "express";
import { verifyDriverAuthToken } from "../middlewares/auth.middleware";
import {
  getRiderAverage,
  getRiderRatings,
} from "../controllers/rider.rating.controller";

const router = Router();

// router.post("/", validateCreateRiderRating, createUserRiderRating);
router.get("/", getRiderRatings);
router.get("/average", getRiderAverage);

export default router;
