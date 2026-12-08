import { Request, Response } from "express";
import RiderRatingService from "../../services/ratings/rider.rating.service";
import respond from "../../utils/respond";
import mongoose from "mongoose";
import { IUser } from "../../models/User.model";

// export const createRiderRating = async (req: Request, res: Response) => {
//   const result = await RiderRatingService.createRating({
//     riderId: req.params.riderId,
//     customerId: (req.user as IUser)?._id,
//     ...req.body,
//   });
//   respond(res, 201, result.message, result.data);
// };

export const getRiderRatings = async (req: Request, res: Response) => {
  const result = await RiderRatingService.getRatings({
    riderId: req.user._id,
    ...(req.query as any),
  });
  respond(res, 200, result.message, result.data);
};

export const getRiderAverage = async (req: Request, res: Response) => {
  const result = await RiderRatingService.getAverageRating({
    riderId: new mongoose.Types.ObjectId(req.user._id),
  });
  respond(res, 200, "Average rider rating", result);
};

// export const reportRiderReview = async (req: Request, res: Response) => {
//   const { ratingId } = req.params;
//   const { comment, reason } = req.body;
//   const riderId = req.user._id;

//   const result = await RiderRatingService.reportReview({
//     ratingId,
//     comment,
//     reason,
//     riderId,
//   });
//   respond(res, 200, "Rider review reported", result);
// };
