import mongoose, { ObjectId, Types } from "mongoose";
import { CustomError, roundToDecimal } from "../../utils";
import RiderRatingModel from "../../models/RiderRating.model";
import BaseRatingService from "./base.rating.service";
import { IUser } from "../../models/User.model";
import DriverService from "../drivers/drivers.service";
import activityEvents, {
  ActivityEvents,
} from "../../events/activities/activities.events";

interface CreateRiderRatingDto {
  orderId: string;
  riderId: string;
  customerId: string;
  rating: number;
  review: string;
  ip?: string;
  userAgent?: string;
}
interface GetRiderRatingsDto {
  riderId?: string;
  rating?: number;
  keyword?: string;
  page?: number;
  limit?: number;
  customerId?: string;
}

class RiderRatingService extends BaseRatingService<any> {
  constructor() {
    super(RiderRatingModel);
  }

  async createRating({
    orderId,
    riderId,
    customerId,
    rating,
    review,
    ip,
    userAgent,
  }: CreateRiderRatingDto) {
    if (!orderId || !riderId || !customerId)
      throw new CustomError("Missing rider or customer ID", 400);
    if (!rating) throw new CustomError("Rating value is required", 400);

    const created = await RiderRatingModel.create({
      orderId: new Types.ObjectId(orderId),
      riderId: new Types.ObjectId(riderId),
      customerId: new Types.ObjectId(customerId),
      rating,
      review,
    });

    await this.cacheRating(riderId);

    activityEvents.emit(ActivityEvents.RIDER_RATING_GIVEN, {
      riderId,
      rating,
      ip,
      userAgent,
    });

    return {
      message: "Rider rating created successfully",
      data: created,
    };
  }

  async getRatings({
    riderId,
    rating,
    keyword,
    page = 1,
    limit = 10,
    customerId,
  }: GetRiderRatingsDto) {
    const filterStages: any[] = [];

    if (riderId)
      filterStages.push({ $match: { riderId: new Types.ObjectId(riderId) } });
    if (rating) filterStages.push({ $match: { rating: Number(rating) } });
    if (customerId)
      filterStages.push({
        $match: { customerId: new Types.ObjectId(customerId) },
      });
    if (keyword)
      filterStages.push({
        $match: { review: { $regex: keyword, $options: "i" } },
      });

    filterStages.push({
      $project: {
        riderId: 1,
        customerId: 1,
        rating: 1,
        review: 1,
        reported: 1,
        createdAt: 1,
      },
    });

    const pipeline = RiderRatingModel.aggregate(filterStages);
    const paginated = await (RiderRatingModel as any).aggregatePaginate(
      pipeline,
      {
        page,
        limit,
        sort: { createdAt: -1 },
      },
    );

    return {
      message: "Rider ratings retrieved successfully",
      data: paginated,
    };
  }

  // Compute and cache average and total rating for a given outlet
  async cacheRating(riderId: string | ObjectId) {
    const rid = new mongoose.Types.ObjectId(riderId as string);
    const result = await RiderRatingModel.aggregate([
      { $match: { riderId: rid } },
      {
        $group: {
          _id: "$riderId",
          average: { $avg: "$rating" },
          totalRating: { $sum: 1 },
        },
      },
    ]);

    const averageRating = roundToDecimal(result[0]?.average ?? 0);
    const totalRating = result[0]?.totalRating ?? 0;

    await DriverService.updateById(riderId, {
      $set: {
        averageRating,
        totalRating,
      },
    });

    // Return a simple payload (optional: could return updatedOutlet)
    // return {
    //   message: "Outlet rating cache updated.",
    //   outlet: updatedOutlet,
    //   cached: { averageRating, totalRating },
    // };
  }
}

export default new RiderRatingService();
