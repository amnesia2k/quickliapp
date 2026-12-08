import { Request, Response } from "express";
import respond from "../../utils/respond";
import mongoose from "mongoose";
import riderRatingService from "../../services/ratings/rider.rating.service";
import { getUserIpAddress } from "../../utils";

export const createUserRiderRating = async (req: Request, res: Response) => {
  const result = await riderRatingService.createRating({
    riderId: req.params.driverId,
    customerId: req.user._id,
    ...req.body,
    ip: getUserIpAddress(req),
    userAgent: req.headers["user-agent"] as string,
  });
  respond(res, 201, result.message, result.data);
};

export const getUserRiderRatings = async (req: Request, res: Response) => {
  const result = await riderRatingService.getRatings({
    riderId: req.params.driverId,
    ...req.query,
  });
  respond(res, 200, result.message, result.data);
};

export const getUserRiderAverage = async (req: Request, res: Response) => {
  const result = await riderRatingService.getAverageRating({
    riderId: new mongoose.Types.ObjectId(req.params.driverId),
  });
  respond(res, 200, "Average rider rating", result);
};

// export const addUserRiderDiscussion = async (req: Request, res: Response) => {
//   const { ratingId } = req.params;
//   const { message } = req.body;
//   const customerId = req.user._id;

//   const result = await riderRatingService.addDiscussionMessage({
//     customerId,
//     message,
//     ratingId,
//     senderType: "customer",
//   });

//   respond(res, 200, result.message, result.data);
// };

//     customerId,
//     message,
//     ratingId,
//     senderType: "customer",
//   });

//   respond(res, 200, result.message, result.data);
// };
