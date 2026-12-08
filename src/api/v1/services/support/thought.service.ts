import mongoose from "mongoose";
import Thought, { IThought } from "../../models/ShareThought";
import { CustomError } from "../../utils";
import { BaseServiceModel } from "../../utils/base";

interface CreateThoughtData {
  userId: string;
  userType: "user" | "rider" | "outlet" | "admin" | "customer";
  category: "suggest" | "improve" | "complain";
  message: string;
}

interface GetThoughtsQuery {
  category?: "suggest" | "improve" | "complain";
  page?: number;
  limit?: number;
}

class ThoughtService extends BaseServiceModel<IThought> {
  static Model = Thought;

  // User sends a thought
  async sendThought(data: CreateThoughtData): Promise<IThought> {
    const { userId, category, message, userType } = data;

    const trimmedMessage = message?.trim();
    if (!trimmedMessage) {
      throw new CustomError("Message cannot be empty", 400);
    }

    const thought = await Thought.create({
      userId: new mongoose.Types.ObjectId(userId),
      userType,
      category,
      message: trimmedMessage,
    });

    return thought;
  }

  // User gets all their own thoughts
  async getUserThoughts(
    userId: string,
    userType: "user" | "rider" | "outlet" | "admin" | "customer" = "customer",
  ): Promise<IThought[]> {
    return await Thought.find({
      userId: new mongoose.Types.ObjectId(userId),
      userType,
    });
  }

  // Admin gets all user thoughts
  async getAllThoughts(params: GetThoughtsQuery) {
    const { category, page = 1, limit = 20 } = params;

    const matchStage: any = {};
    if (category) matchStage.category = category;

    const pipeline = [
      { $match: matchStage },
      {
        $lookup: {
          from: "users",
          localField: "userId",
          foreignField: "_id",
          as: "user",
          pipeline: [{ $project: { fullName: 1, email: 1, _id: 1 } }],
        },
      },
      { $addFields: { user: { $arrayElemAt: ["$user", 0] } } },
      { $sort: { createdAt: -1 } },
    ];

    const options = { page, limit };

    const paginated = await this.model.aggregatePaginate(
      this.model.aggregate(pipeline),
      options,
    );

    return paginated;
  }
}

const thoughtService = new ThoughtService();
export default thoughtService;
