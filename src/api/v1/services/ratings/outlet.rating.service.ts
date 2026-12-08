import mongoose, { ObjectId, Types } from "mongoose";
import OutletRatingModel from "../../models/OutletRating.model";
import { CustomError, roundToDecimal } from "../../utils";
import outletsService from "../outlets/outlets.service";
import BaseRatingService from "./base.rating.service";
import { buildSearchFilter } from "../../utils/search/search.filter.util";
import activityEvents, {
  ActivityEvents,
} from "../../events/activities/activities.events";

interface CreateOutletRatingDto {
  orderId: string;
  outletId: string;
  customerId: string;
  rating: number;
  review: string;
  ip?: string;
  userAgent?: string;
}
interface GetOutletRatingsDto {
  outletId?: string;
  rating?: number;
  keyword?: string;
  search?: string;
  page?: number;
  limit?: number;
  customerId?: string;
}

interface AddDiscussionMessageDto {
  ratingId: string;
  message: string;
  // user: IUser | IVendor;
  senderType: "customer" | "vendor";
  customerId?: string;
  outletId?: string;
}
class OutletRatingService extends BaseRatingService<any> {
  constructor() {
    super(OutletRatingModel);
  }

  async createRating({
    orderId,
    outletId,
    customerId,
    rating,
    review,
    ip,
    userAgent,
  }: CreateOutletRatingDto) {
    if (!orderId || !outletId || !customerId)
      throw new CustomError("Missing outlet or customer ID", 400);
    if (!rating) throw new CustomError("Rating value is required", 400);

    const created = await OutletRatingModel.create({
      orderId: new Types.ObjectId(orderId),
      outletId: new Types.ObjectId(outletId),
      customerId: new Types.ObjectId(customerId),
      rating,
      review,
    });

    await this.cacheRating(outletId);

    activityEvents.emit(ActivityEvents.OUTLET_RATING_GIVEN, {
      outletId,
      rating,
      ip,
      userAgent,
    });

    return {
      message: "Rating created successfully",
      data: created,
    };
  }

  async getRatings({
    outletId,
    rating,
    keyword,
    search,
    page = 1,
    limit = 10,
    customerId,
  }: GetOutletRatingsDto) {
    const filterStages: any[] = [];

    if (outletId)
      filterStages.push({ $match: { outletId: new Types.ObjectId(outletId) } });
    if (rating) filterStages.push({ $match: { rating: Number(rating) } });
    if (customerId)
      filterStages.push({
        $match: { customerId: new Types.ObjectId(customerId) },
      });
    const searchValue = typeof search === "string" ? search : keyword;
    const searchFilter = buildSearchFilter({ search: searchValue }, [
      "review",
      "discussion.message",
    ]);
    if (searchFilter) {
      filterStages.push({ $match: searchFilter });
    }

    filterStages.push({
      $lookup: {
        from: "users",
        localField: "customerId",
        foreignField: "_id",
        as: "customer",
        pipeline: [
          {
            $project: {
              fullname: 1,
              email: 1,
              phone: 1,
              profilePicture: 1,
            },
          },
        ],
      },
    });

    filterStages.push({
      $addFields: {
        customer: { $arrayElemAt: ["$customer", 0] },
      },
    });

    filterStages.push({
      $project: {
        outletId: 1,
        customerId: 1,
        rating: 1,
        review: 1,
        discussion: 1,
        reported: 1,
        createdAt: 1,
        customerName: "$customer.fullname",
      },
    });

    const pipeline = OutletRatingModel.aggregate(filterStages);
    const paginated = await OutletRatingModel.aggregatePaginate(pipeline, {
      page,
      limit,
      sort: { createdAt: -1 },
    });

    return {
      message: "Outlet ratings retrieved successfully",
      data: paginated,
    };
  }

  async addDiscussionMessage({
    ratingId,
    message,
    customerId,
    senderType,
    outletId,
  }: AddDiscussionMessageDto) {
    if (!message)
      throw new CustomError("Missing required discussion fields", 400);

    const updated = await OutletRatingModel.findOneAndUpdate(
      {
        _id: ratingId,
        ...(senderType === "customer"
          ? { customerId }
          : senderType === "vendor"
            ? { outletId }
            : {}),
      },
      {
        $push: {
          discussion: {
            senderType,
            message,
            createdAt: new Date(),
          },
        },
      },
      { new: true },
    );

    await this.cacheRating(outletId as string);

    if (!updated) throw new CustomError("Review not found", 404);

    return {
      message: "Discussion message added successfully",
      data: updated,
    };
  }

  // Compute and cache average and total rating for a given outlet
  async cacheRating(outletId: string | ObjectId) {
    const oid = new mongoose.Types.ObjectId(outletId as string);
    const result = await OutletRatingModel.aggregate([
      { $match: { outletId: oid } },
      {
        $group: {
          _id: "$outletId",
          average: { $avg: "$rating" },
          totalRating: { $sum: 1 },
        },
      },
    ]);

    const averageRating = roundToDecimal(result[0]?.average ?? 0);
    const totalRating = result[0]?.totalRating ?? 0;

    await outletsService.updateById(outletId, {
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

export default new OutletRatingService();
