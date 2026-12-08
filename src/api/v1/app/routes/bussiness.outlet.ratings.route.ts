import { Router } from "express";
import {
  addOutletDiscussion,
  getOutletAverage,
  getOutletRatings,
  reportOutletReview,
} from "../controllers/bussiness.outlet.ratings.controller";
import {
  validateAddOutletDiscussion,
  validateGetOutletAverage,
  validateGetOutletRatings,
  validateReportOutletReview,
} from "../../utils/validators/outlet.rating.validator";

const router = Router({ mergeParams: true });

// Outlets ratings and reviews endpoints
router.get("/", validateGetOutletRatings, getOutletRatings);
router.get("/average", validateGetOutletAverage, getOutletAverage);
router.post(
  "/:ratingId/discussion",
  validateAddOutletDiscussion,
  addOutletDiscussion,
);
router.post(
  "/:ratingId/report",
  validateReportOutletReview,
  reportOutletReview,
);

export default router;
