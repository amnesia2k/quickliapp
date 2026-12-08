import { Router } from "express";
import {
  validateAddOutletDiscussion,
  validateGetOutletAverage,
  validateGetOutletRatings,
  validateReportOutletReview,
} from "../../utils/validators/staff.outlet.rating.validator";
import {
  addOutletDiscussion,
  getOutletAverage,
  getOutletRatings,
  reportOutletReview,
} from "../controllers/staff.outlets.ratings.controller";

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
