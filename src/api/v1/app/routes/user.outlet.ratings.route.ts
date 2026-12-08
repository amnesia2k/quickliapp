import {
  validateAddOutletDiscussion,
  validateCreateOutletRating,
  validateGetOutletAverage,
  validateGetOutletRatings,
} from "../../utils/validators/outlet.rating.validator";
import { Router } from "express";
import {
  addUserOutletDiscussion,
  createUserOutletRating,
  getUserOutletAverage,
  getUserOutletRatings,
} from "../controllers/user.outlets.ratings.controller";

const router = Router({ mergeParams: true });

// Users ratings and reviews endpoints
router.post("/", validateCreateOutletRating, createUserOutletRating);
router.get("/", validateGetOutletRatings, getUserOutletRatings);
router.get("/average", validateGetOutletAverage, getUserOutletAverage);

//:id should be ratingId/reviewId
router.post(
  "/:ratingId/discussion",
  validateAddOutletDiscussion,
  addUserOutletDiscussion,
);

export default router;
