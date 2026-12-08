import { Request, Response } from "express";
import OutletRatingService from "../../services/ratings/outlet.rating.service";
import respond from "../../utils/respond";
import mongoose from "mongoose";

export const getOutletRatings = async (req: Request, res: Response) => {
  const { outletId } = req.user;

  const result = await OutletRatingService.getRatings({
    outletId,
    ...req.query,
  });

  respond(res, 200, result.message, result.data);
};

export const getOutletAverage = async (req: Request, res: Response) => {
  const result = await OutletRatingService.getAverageRating({
    outletId: new mongoose.Types.ObjectId(req.user.outletId),
  });

  respond(res, 200, "Average outlet rating", result);
};

export const addOutletDiscussion = async (req: Request, res: Response) => {
  const { outletId } = req.user;
  const { ratingId } = req.params;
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
  const { outletId } = req.user;

  const result = await OutletRatingService.reportReview({
    reason,
    ratingId,
    comment,
    outletId,
  });

  respond(res, 200, "Review has been reported", result);
};
