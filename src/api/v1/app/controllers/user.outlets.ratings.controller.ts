import { Request, Response } from "express";
import OutletRatingService from "../../services/ratings/outlet.rating.service";
import respond from "../../utils/respond";
import mongoose from "mongoose";
import { getUserIpAddress } from "../../utils";

export const createUserOutletRating = async (req: Request, res: Response) => {
  const result = await OutletRatingService.createRating({
    outletId: req.params.outletId,
    customerId: req.user._id,
    ...req.body,
    ip: getUserIpAddress(req),
    userAgent: req.headers["user-agent"] as string,
  });
  respond(res, 201, result.message, result.data);
};

export const getUserOutletRatings = async (req: Request, res: Response) => {
  const result = await OutletRatingService.getRatings({
    outletId: req.params.outletId,
    ...req.query,
  });
  respond(res, 200, result.message, result.data);
};

export const getUserOutletAverage = async (req: Request, res: Response) => {
  const result = await OutletRatingService.getAverageRating({
    outletId: new mongoose.Types.ObjectId(req.params.outletId),
  });
  respond(res, 200, "Average outlet rating", result);
};

export const addUserOutletDiscussion = async (req: Request, res: Response) => {
  const { ratingId } = req.params;
  const { message } = req.body;
  const customerId = req.user._id;

  const result = await OutletRatingService.addDiscussionMessage({
    customerId,
    message,
    ratingId,
    senderType: "customer",
  });

  respond(res, 200, result.message, result.data);
};
