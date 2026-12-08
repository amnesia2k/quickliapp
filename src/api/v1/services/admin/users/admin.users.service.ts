import { AggregatePaginateResult, Types } from "mongoose";
import { IUserService } from "../../users/user.service";
import User from "@/api/v1/models/User.model";
import Business from "@/api/v1/models/Business.model";
import Driver from "@/api/v1/models/Driver.model";
import { CustomError } from "@/api/v1/utils";
import Order from "@/api/v1/models/Order.model";
import Referral from "@/api/v1/models/Referral.model";
import Transaction from "@/api/v1/models/Transactions.model";
import SettingsService from "../../settings/settings.service";
import cacheManager from "../../cache/cache.manager";
import { DEFAULT_SETTINGS } from "../../settings/settings.defaults";
import { buildSearchFilter } from "../../../utils/search/search.filter.util";
import moment from "moment";

interface IUserSummary {
  _id: string;
  name: string;
  email: string;
  phone: string;
  orders: number;
  referrals: number;
  complaints: number;
  status: string;
}

class AdminUsersServiceImpl extends IUserService {
  async listAllUsers(
    params: {
      search?: string;
      page?: number;
      limit?: number;
      location?: string;
      dateJoined?: string;
      status?: "active" | "inactive";
    } = {},
  ): Promise<AggregatePaginateResult<IUserSummary>> {
    // add after IUser - & { _id: string }
    const {
      search,
      page = 1,
      limit = 10,
      location,
      dateJoined,
      status,
    } = params;

    // Setup options object as in the referenced context
    const aggOptions = {
      page,
      limit,
    };

    const pipeline: any[] = [];

    const searchFilter = buildSearchFilter({ search }, [
      "fullname",
      "email",
      "phone",
    ]);

    if (searchFilter) {
      pipeline.push({ $match: searchFilter });
    }

    // Custom strict date filter via bounds
    if (dateJoined) {
      const date = moment(dateJoined);
      const startOfDay = date.startOf("day").toDate();
      const endOfDay = moment(dateJoined).endOf("day").toDate();
      pipeline.push({
        $match: { createdAt: { $gte: startOfDay, $lte: endOfDay } },
      });
    }

    // Custom Location Check
    if (location) {
      const locationRegex = new RegExp(location, "i");
      pipeline.push({
        $match: {
          $or: [
            { "location.city": { $regex: locationRegex } },
            { "location.state": { $regex: locationRegex } },
            { "location.country": { $regex: locationRegex } },
            { "location.address": { $regex: locationRegex } },
          ],
        },
      });
    }

    // Status filter
    if (status) {
      pipeline.push({
        $match: {
          deactivated: status === "inactive",
        },
      });
    }

    pipeline.push(
      // convert _id to string just in case
      {
        $addFields: {
          userIdString: { $toString: "$_id" },
        },
      },
      // Lookup orders using correct field: userId
      {
        $lookup: {
          from: "orders", // collection name in MongoDB
          let: { userObjId: "$_id", userStrId: "$userIdString" },
          pipeline: [
            {
              $match: {
                $expr: {
                  $or: [
                    { $eq: ["$userId", "$$userObjId"] },
                    { $eq: ["$userId", "$$userStrId"] },
                  ],
                },
              },
            },
          ],
          as: "orders",
        },
      },
      {
        $addFields: {
          orderCount: { $size: "$orders" },
        },
      },
      {
        $lookup: {
          from: "referrals",
          let: { userId: "$_id" },
          pipeline: [
            {
              $match: {
                $expr: {
                  $and: [
                    { $eq: ["$userId", "$$userId"] },
                    { $eq: ["$userType", "user"] },
                  ],
                },
              },
            },
            { $count: "count" },
          ],
          as: "referralCountData",
        },
      },
      {
        $addFields: {
          referralCount: {
            $ifNull: [{ $arrayElemAt: ["$referralCountData.count", 0] }, 0],
          },
        },
      },
      {
        $project: {
          _id: 1,
          name: "$fullname",
          email: 1,
          phone: 1,
          orders: "$orderCount",
          referrals: "$referralCount",
          complaints: { $literal: 0 },
          status: {
            $cond: [{ $eq: ["$deactivated", true] }, "inactive", "active"],
          },
        },
      },
    );

    const aggregation = User.aggregate(pipeline);

    const paginatedResults = await User.aggregatePaginate<IUserSummary>(
      aggregation,
      aggOptions,
    );

    return paginatedResults;
  }

  async userInfoById(userId: string) {
    if (!Types.ObjectId.isValid(userId)) {
      throw new CustomError("Invalid user id", 400);
    }

    const userObjectId = new Types.ObjectId(userId);

    const user = await User.findById(userObjectId)
      .select("-password -tokens")
      .lean();

    if (!user) throw new CustomError("User not found", 404);

    const [orderStats] = await Order.aggregate([
      { $match: { userId: userObjectId, isDeleted: false } },
      { $sort: { createdAt: -1, _id: -1 } },
      {
        $group: {
          _id: null,
          totalOrders: { $sum: 1 },
          totalSpend: { $sum: "$total" },
          recentOrder: { $first: "$$ROOT" },
        },
      },
      {
        $project: {
          _id: 0,
          totalOrders: 1,
          totalSpend: 1,
          recentOrder: {
            price: "$recentOrder.total",
            purchasedItems: {
              $map: {
                input: "$recentOrder.items",
                as: "item",
                in: { name: "$$item.name", price: "$$item.price" },
              },
            },
          },
        },
      },
    ]);

    const totalReferrals = await Referral.countDocuments({
      userId: userObjectId,
      userType: "user",
    });

    const [rewardStats] = await Transaction.aggregate([
      {
        $match: {
          userId: userObjectId,
          userTransactionType: "referral",
          status: "successful",
        },
      },
      {
        $group: {
          _id: null,
          totalRewards: { $sum: "$amount" },
        },
      },
    ]);

    return {
      customerDetails: {
        name: user.fullname ?? null,
        profilePicture: user.profilePicture ?? null,
        phone: user.phone ?? null,
        email: user.email ?? null,
        status: user.deactivated ? "inactive" : "active",
        dateJoined: user.createdAt ?? null,
        lastLogin: user.lastLogin ?? null,
        influencerMode: user.influencerMode ?? false,
        referralCode: user.referralCode ?? null,
        referredByCode: user.referredByCode ?? null,
        referredAt: user.referredAt ?? null,
        wallet: user.wallet,
      },
      orderSummary: {
        totalOrders: orderStats?.totalOrders ?? 0,
        totalSpend: orderStats?.totalSpend ?? 0,
        recentOrder: orderStats?.recentOrder ?? null,
      },
      totalReferrals,
      totalRewards: rewardStats?.totalRewards ?? 0,
      level: user.level ?? "starter",
      points: user.points ?? 0,
    };
  }

  async getUserOrderHistory(
    userId: string,
    options: { page?: number; limit?: number } = {},
  ) {
    if (!Types.ObjectId.isValid(userId)) {
      throw new CustomError("Invalid user id", 400);
    }

    const page = options.page || 1;
    const limit = options.limit || 5;
    const userObjectId = new Types.ObjectId(userId);

    return cacheManager.wrap(
      `admin:user:orders:${userId}:p${page}:l${limit}`,
      async () => {
        const query = Order.find({ userId: userObjectId, isDeleted: false })
          .select("orderId total createdAt status")
          .sort({ createdAt: -1, _id: -1 });

        const results = await Order.paginate(query, { page, limit });

        // Map to match the requested structure (orderId, amount, date, status)
        return {
          ...results,
          docs: results.docs.map((order: any) => ({
            orderId: order.orderId,
            amount: order.total,
            date: order.createdAt,
            status: order.status,
          })),
        };
      },
      300,
    );
  }

  async getUserReferrals(
    userId: string,
    options: { page?: number; limit?: number } = {},
  ) {
    if (!Types.ObjectId.isValid(userId)) {
      throw new CustomError("Invalid user id", 400);
    }

    const page = options.page || 1;
    const limit = options.limit || 5;
    const userObjectId = new Types.ObjectId(userId);

    return cacheManager.wrap(
      `admin:user:referrals:${userId}:p${page}:l${limit}`,
      async () => {
        const aggregation = Referral.aggregate([
          { $match: { userId: userObjectId } },
          { $sort: { createdAt: -1 } },
          {
            $lookup: {
              from: "users",
              localField: "referreeId",
              foreignField: "_id",
              as: "referree",
            },
          },
          { $unwind: { path: "$referree", preserveNullAndEmptyArrays: true } },
          {
            $project: {
              _id: 0,
              fullname: "$referree.fullname",
              status: 1,
              earnings: 1,
              createdAt: 1,
            },
          },
        ]);

        return Referral.aggregatePaginate(aggregation, { page, limit });
      },
      300,
    );
  }

  async getUserRewardHistory(
    userId: string,
    options: { page?: number; limit?: number } = {},
  ) {
    if (!Types.ObjectId.isValid(userId)) {
      throw new CustomError("Invalid user id", 400);
    }

    const page = options.page || 1;
    const limit = options.limit || 5;
    const userObjectId = new Types.ObjectId(userId);

    return cacheManager.wrap(
      `admin:user:rewards:${userId}:p${page}:l${limit}`,
      async () => {
        const query = Transaction.find({
          userId: userObjectId,
          userTransactionType: "referral",
          status: "successful",
        })
          .select("amount status createdAt description")
          .sort({ createdAt: -1 });

        return Transaction.paginate(query, { page, limit });
      },
      300,
    );
  }

  async getUserBadgeProgress(userId: string) {
    if (!Types.ObjectId.isValid(userId)) {
      throw new CustomError("Invalid user id", 400);
    }

    return cacheManager.wrap(
      `admin:user:badge-progress:${userId}`,
      async () => {
        const user = await User.findById(userId).select("level points").lean();
        if (!user) throw new CustomError("User not found", 404);

        const settings = await SettingsService.getSettingsCached();
        const levelConfig =
          settings.levelConfig || DEFAULT_SETTINGS.levelConfig!;
        const points = user.points ?? 0;
        const steps = Object.entries(levelConfig)
          .sort(([, a], [, b]) => (a as number) - (b as number))
          .map(([name, threshold]) => ({
            name,
            threshold: threshold as number,
            isAchieved: points >= (threshold as number),
          }));

        const next = steps.find((s) => !s.isAchieved);
        const current = steps[steps.indexOf(next!) - 1] || steps[0];

        return {
          level: user.level,
          points,
          nextLevel: next?.name || null,
          pointsToNext: next ? Math.max(0, next.threshold - points) : 0,
          progressPercentage: next
            ? Math.round(
                Math.min(
                  100,
                  Math.max(
                    0,
                    ((points - current.threshold) /
                      (next.threshold - current.threshold)) *
                      100,
                  ),
                ),
              )
            : 100,
          steps,
        };
      },
      300,
    );
  }

  async getUserReferralData(userId: string) {
    const [referralsTable, rewardHistory, badgeProgress] = await Promise.all([
      this.getUserReferrals(userId),
      this.getUserRewardHistory(userId),
      this.getUserBadgeProgress(userId),
    ]);

    return {
      referralsTable: (referralsTable as any).docs,
      rewardHistory: (rewardHistory as any).docs,
      badgeProgress,
    };
  }

  /**
   * Toggle influencer mode for a user.
   */
  async toggleInfluencerMode(userId: string, enabled: boolean) {
    if (!Types.ObjectId.isValid(userId)) {
      throw new CustomError("Invalid user id", 400);
    }

    const user = await User.findById(userId);
    if (!user) throw new CustomError("User not found", 404);

    user.influencerMode = enabled;
    await user.save();

    return {
      userId: user._id,
      influencerMode: user.influencerMode,
    };
  }

  /**
   * Customize a user's referral code.
   * Checks uniqueness across User, Business, and Driver collections.
   */
  async customizeReferralCode(userId: string, newCode: string) {
    if (!Types.ObjectId.isValid(userId)) {
      throw new CustomError("Invalid user id", 400);
    }

    const user = await User.findById(userId);
    if (!user) throw new CustomError("User not found", 404);

    const normalizedCode = newCode.trim().toLowerCase();

    if (!normalizedCode || normalizedCode.length < 2) {
      throw new CustomError("Referral code must be at least 2 characters", 400);
    }

    const oldCode = user.referralCode;

    if (oldCode === normalizedCode) {
      return { userId: user._id, referralCode: normalizedCode };
    }

    // Check uniqueness across all collections (excluding the current user)
    const [existingUser, existingBusiness, existingDriver] = await Promise.all([
      User.findOne({
        referralCode: normalizedCode,
        _id: { $ne: user._id },
      }).select("referralCode"),
      Business.findOne({ referralCode: normalizedCode }).select("referralCode"),
      Driver.findOne({ referralCode: normalizedCode }).select("referralCode"),
    ]);

    if (existingUser || existingBusiness || existingDriver) {
      throw new CustomError("Referral Code is taken", 400);
    }

    // Update the user's referral code
    user.referralCode = normalizedCode;
    await user.save();

    // Propagate the code change across all related records
    if (oldCode) {
      await Promise.all([
        // Update all Referral records where this user was the referrer
        Referral.updateMany(
          { userId: user._id, code: oldCode },
          { $set: { code: normalizedCode } },
        ),
        // Update referredByCode on users who were referred by the old code
        User.updateMany(
          { referredByCode: oldCode },
          { $set: { referredByCode: normalizedCode } },
        ),
        // Update referredByCode on businesses who were referred by the old code
        Business.updateMany(
          { referredByCode: oldCode },
          { $set: { referredByCode: normalizedCode } },
        ),
        // Update referredByCode on drivers who were referred by the old code
        Driver.updateMany(
          { referredByCode: oldCode },
          { $set: { referredByCode: normalizedCode } },
        ),
      ]);
    }

    return {
      userId: user._id,
      referralCode: user.referralCode,
    };
  }
}

const AdminUsersService = new AdminUsersServiceImpl();

export default AdminUsersService;
