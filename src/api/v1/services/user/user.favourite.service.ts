import mongoose from "mongoose";
import FavouriteOutlet, {
  IFavouriteOutlet,
} from "@/api/v1/models/FavouriteOutlet.model";
import Outlet from "@/api/v1/models/Outlet.model";
import { BaseServiceModel } from "@/api/v1/utils/base";
import { CustomError } from "@/api/v1/utils";
import { userOutletProjectionExclusionList } from "../outlets/outlet.projection.constant";
import {
  DEFAULT_GROCERY_IMAGE,
  DEFAULT_RESTAURANT_IMAGE,
} from "../outlets/outlet.constants";

const { Types } = mongoose;

class FavouriteOutletService extends BaseServiceModel<IFavouriteOutlet> {
  static Model = FavouriteOutlet;

  private toObjectId(id: string, field: string) {
    if (!Types.ObjectId.isValid(id)) {
      throw new CustomError(`Invalid ${field}`, 400);
    }

    return new Types.ObjectId(id);
  }

  async addToFavourites(userId: string, outletId: string) {
    const userObjectId = this.toObjectId(userId, "userId");
    const outletObjectId = this.toObjectId(outletId, "outletId");

    const existing = await FavouriteOutlet.findOne({
      userId: userObjectId,
      outletId: outletObjectId,
    });

    if (existing) {
      throw new CustomError("Already marked as favourite", 400);
    }

    const result = await FavouriteOutlet.create({
      userId: userObjectId,
      outletId: outletObjectId,
    });

    return result;
  }

  async removeFromFavourites(userId: string, outletId: string) {
    const userObjectId = this.toObjectId(userId, "userId");
    const outletObjectId = this.toObjectId(outletId, "outletId");

    const deleted = await FavouriteOutlet.findOneAndDelete({
      userId: userObjectId,
      outletId: outletObjectId,
    });

    if (!deleted) {
      throw new CustomError("Not in favourites", 404);
    }

    return deleted;
  }

  async getFavouriteOutlets(userId: string, page: number, limit: number) {
    const userObjectId = this.toObjectId(userId, "userId");
    const pageNumber = Number(page) > 0 ? Number(page) : 1;
    const limitNumber = Number(limit) > 0 ? Number(limit) : 10;

    const pipeline = [
      {
        $match: {
          userId: userObjectId,
        },
      },
      {
        $lookup: {
          from: "outlets",
          localField: "outletId",
          foreignField: "_id",
          as: "outlet",
        },
      },
      {
        $unwind: "$outlet",
      },
      {
        $lookup: {
          from: "businesses",
          localField: "outlet.businessId",
          foreignField: "_id",
          as: "business",
        },
      },
      {
        $unwind: {
          path: "$business",
          preserveNullAndEmptyArrays: true,
        },
      },
      {
        $addFields: {
          "outlet.businessCategory": "$business.businessCategory",
        },
      },
      {
        $project: {
          _id: 0,
          outlet: "$outlet",
        },
      },
    ];

    const aggregation = FavouriteOutlet.aggregate(pipeline);

    return FavouriteOutlet.aggregatePaginate(aggregation, {
      page: pageNumber,
      limit: limitNumber,
    });
  }

  async getTopRatedOutlets(page: number, limit: number, userId?: string) {
    const pageNumber = Number(page) > 0 ? Number(page) : 1;
    const limitNumber = Number(limit) > 0 ? Number(limit) : 10;

    const pipeline: any[] = [];

    // Ensure we only show active and visible outlets
    pipeline.push({
      $match: {
        status: "active",
        visible: true,
        isDeleted: { $ne: true },
      },
    });

    // Hide outlets without live/visible products
    pipeline.push({
      $lookup: {
        from: "products",
        let: { outletId: "$_id" },
        pipeline: [
          {
            $match: {
              $expr: {
                $eq: ["$outletId", "$$outletId"],
              },
              live: true,
              isVisible: true,
            },
          },
          { $limit: 1 },
          {
            $project: {
              images: 1,
            },
          },
        ],
        as: "products",
      },
    });

    // Keep only outlets with at least 1 product
    pipeline.push({
      $match: {
        "products.0": { $exists: true },
      },
    });

    pipeline.push({
      $sort: { averageRating: -1, createdAt: -1 },
    });

    pipeline.push({
      $lookup: {
        from: "businesses",
        localField: "businessId",
        foreignField: "_id",
        as: "business",
      },
    });

    pipeline.push({
      $unwind: {
        path: "$business",
        preserveNullAndEmptyArrays: true,
      },
    });

    pipeline.push({
      $addFields: {
        averageRating: {
          $round: [{ $ifNull: ["$averageRating", 0] }, 1],
        },
        totalRating: { $ifNull: ["$totalRating", 0] },
        image: {
          $cond: {
            if: {
              $and: [{ $ifNull: ["$image", false] }, { $ne: ["$image", ""] }],
            },
            then: "$image",
            else: {
              $let: {
                vars: {
                  productImage: {
                    $arrayElemAt: [
                      {
                        $ifNull: [
                          { $arrayElemAt: ["$products.images", 0] },
                          [],
                        ],
                      },
                      0,
                    ],
                  },
                },
                in: {
                  $cond: {
                    if: {
                      $and: [
                        { $ifNull: ["$$productImage", false] },
                        { $ne: ["$$productImage", ""] },
                      ],
                    },
                    then: "$$productImage",
                    else: {
                      $cond: {
                        if: {
                          $eq: ["$business.businessCategory", "restaurant"],
                        },
                        then: DEFAULT_RESTAURANT_IMAGE,
                        else: {
                          $cond: {
                            if: {
                              $eq: ["$business.businessCategory", "grocery"],
                            },
                            then: DEFAULT_GROCERY_IMAGE,
                            else: "$image",
                          },
                        },
                      },
                    },
                  },
                },
              },
            },
          },
        },
      },
    });

    if (userId && Types.ObjectId.isValid(userId)) {
      const userObjectId = new Types.ObjectId(userId);

      pipeline.push({
        $lookup: {
          from: "favouriteoutlets",
          let: { outletId: "$_id" },
          pipeline: [
            {
              $match: {
                $expr: {
                  $and: [
                    { $eq: ["$outletId", "$$outletId"] },
                    { $eq: ["$userId", userObjectId] },
                  ],
                },
              },
            },
            { $limit: 1 },
          ],
          as: "favouriteRefs",
        },
      });

      pipeline.push({
        $addFields: {
          favourite: { $gt: [{ $size: "$favouriteRefs" }, 0] },
        },
      });
    } else {
      pipeline.push({
        $addFields: {
          favourite: false,
        },
      });
    }

    pipeline.push({
      $project: userOutletProjectionExclusionList,
    });

    const aggregation = Outlet.aggregate(pipeline);

    return Outlet.aggregatePaginate(aggregation, {
      page: pageNumber,
      limit: limitNumber,
    });
  }
}
const UserFavouriteService = new FavouriteOutletService();
export default UserFavouriteService;
