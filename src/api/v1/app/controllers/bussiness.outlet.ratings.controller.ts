import { Request, Response } from "express";
import OutletRatingService from "../../services/ratings/outlet.rating.service";
import respond from "../../utils/respond";
import mongoose from "mongoose";

export const getOutletRatings = async (req: Request, res: Response) => {
  const result = await OutletRatingService.getRatings({
    outletId: req.params.outletId,
    ...req.query,
  });

  respond(res, 200, result.message, result.data);
};

export const getOutletAverage = async (req: Request, res: Response) => {
  const result = await OutletRatingService.getAverageRating({
    outletId: new mongoose.Types.ObjectId(req.params.outletId),
  });

  respond(res, 200, "Average outlet rating", result);
};

export const addOutletDiscussion = async (req: Request, res: Response) => {
  const { ratingId, outletId } = req.params;
  const { message } = req.body;

  const result = await OutletRatingService.addDiscussionMessage({
    outletId,
    message,
    ratingId,
    senderType: "vendor",
  });
  respond(res, 200, result.message, result.data);
};

export const reportOutletReview = async (req: Request, res: Response) => {
  const { ratingId } = req.params;
  const { comment, reason } = req.body;
  const { outletId } = req.params;

  const result = await OutletRatingService.reportReview({
    reason,
    ratingId,
    comment,
    outletId,
  });

  respond(res, 200, "Review has been reported", result);
};
