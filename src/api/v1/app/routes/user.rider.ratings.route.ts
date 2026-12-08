import { Router } from "express";
import {
  createUserRiderRating,
  getUserRiderAverage,
  getUserRiderRatings,
} from "../controllers/user.riders.ratings.controller";
import {
  validateCreateRiderRating,
  validateGetRiderAverage,
  validateGetRiderRatings,
} from "../../utils/validators/rider.rating.validator";

const router = Router({ mergeParams: true });

// Users ratings and reviews endpoints
router.post("/", validateCreateRiderRating, createUserRiderRating);
router.get("/", validateGetRiderRatings, getUserRiderRatings);
router.get("/average", validateGetRiderAverage, getUserRiderAverage);

export default router;
