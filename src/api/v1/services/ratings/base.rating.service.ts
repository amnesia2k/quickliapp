import { Model } from "mongoose";
import { CustomError, roundToDecimal } from "../../utils";

interface ReportReviewDto {
  ratingId: string;
  reason: string;
  comment?: string;
  outletId?: string;
  riderId?: string;
}
export default abstract class BaseRatingService<TDoc> {
  protected model: Model<any>;

  constructor(model: Model<any>) {
    this.model = model;
  }

  async getAverageRating(match: Record<string, any>) {
    try {
      const result = await this.model.aggregate([
        { $match: match },
        {
          $group: {
            _id:
              (match.outletId ?? match.riderId)
                ? (match.outletId ?? match.riderId)
                : "$_id",
            average: { $avg: "$rating" },
            totalReviews: { $sum: 1 },
          },
        },
      ]);

      const average = roundToDecimal(result[0]?.average ?? 0);
      const totalReviews = result[0]?.totalReviews ?? 0;

      return { average, totalReviews };
    } catch (error: any) {
      throw new CustomError("Failed to calculate average rating", 500);
    }
  }

  async reportReview({
    ratingId,
    outletId,
    riderId,
    reason,
    comment,
  }: ReportReviewDto) {
    try {
      const rating = await this.model.findByIdAndUpdate(
        {
          _id: ratingId,
          ...(outletId ? { outletId } : {}),
          ...(riderId ? { riderId } : {}),
        },
        { $set: { reported: { reason, comment } } },
        { new: true },
      );

      if (!rating) throw new CustomError("Review not found", 404);
      return rating;
    } catch (error: any) {
      throw new CustomError("Failed to report review", 400);
    }
  }
}
