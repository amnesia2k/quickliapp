import { ActivityLog } from "@/api/v1/models/ActivityLog.model";
import Driver from "@/api/v1/models/Driver.model";
import Referral from "@/api/v1/models/Referral.model";
import Transaction from "@/api/v1/models/Transactions.model";
import User from "@/api/v1/models/User.model";
import Vendor from "@/api/v1/models/Vendor.model";
import Business from "@/api/v1/models/Business.model";
import DriverTransaction from "@/api/v1/models/DriverTransaction.model";
import VendorTransaction from "@/api/v1/models/VendorTransaction.model";
import { CustomError } from "@/api/v1/utils";
import { PipelineStage, Types } from "mongoose";
import { Parser } from "json2csv";
import moment from "moment";
import ENV from "@/api/v1/constants/env.constant";
import Settings from "@/api/v1/models/Settings.model";
import CacheManager from "@/api/v1/services/cache/cache.manager";

class AdminReferral {
  async getReferralMetrics() {
    return await CacheManager.wrap(
      "admin:referral:metrics",
      async () => {
        const totalReferrals = await Referral.countDocuments();

        const rewardsResult = await Referral.aggregate([
          {
            $group: {
              _id: null,
              total: { $sum: "$earnings" },
            },
          },
        ]);
        const rewardsIssued = rewardsResult[0]?.total || 0;

        const revenueResult = await Referral.aggregate([
          {
            $match: {
              status: "completed",
            },
          },
          {
            $lookup: {
              from: "orders",
              let: { refId: "$referreeId", refType: "$referreeType" },
              pipeline: [
                {
                  $match: {
                    $expr: {
                      $and: [
                        {
                          $or: [
                            {
                              $and: [
                                { $eq: ["$$refType", "user"] },
                                { $eq: ["$userId", "$$refId"] },
                              ],
                            },
                            {
                              $and: [
                                { $eq: ["$$refType", "vendor"] },
                                { $eq: ["$businessId", "$$refId"] },
                              ],
                            },
                          ],
                        },
                        { $eq: ["$status", "completed"] },
                      ],
                    },
                  },
                },
                { $sort: { createdAt: 1 } },
                { $limit: 1 },
              ],
              as: "orderRevenue",
            },
          },
          {
            $lookup: {
              from: "deliveries",
              let: { refId: "$referreeId", refType: "$referreeType" },
              pipeline: [
                {
                  $match: {
                    $expr: {
                      $and: [
                        { $eq: ["$$refType", "driver"] },
                        { $eq: ["$driverId", "$$refId"] },
                        { $eq: ["$completed", true] },
                      ],
                    },
                  },
                },
                { $sort: { createdAt: 1 } },
                { $limit: 1 },
              ],
              as: "deliveryRevenue",
            },
          },
          {
            $project: {
              revenue: {
                $cond: [
                  { $gt: [{ $size: "$orderRevenue" }, 0] },
                  { $arrayElemAt: ["$orderRevenue.total", 0] },
                  {
                    $ifNull: [
                      { $arrayElemAt: ["$deliveryRevenue.price", 0] },
                      0,
                    ],
                  },
                ],
              },
            },
          },
          {
            $group: {
              _id: null,
              totalRevenue: { $sum: "$revenue" },
            },
          },
        ]);

        const revenueGenerated = revenueResult[0]?.totalRevenue || 0;
        const conversionRate = await this.calculateConversionRate();
        const activePrograms = await this.getActiveProgramsCount();

        return {
          totalReferrals,
          rewardsIssued,
          revenueGenerated,
          conversionRate,
          activePrograms,
          flaggedCases: 0,
        };
      },
      300,
    );
  }

  async getReferralTrends() {
    return await CacheManager.wrap(
      "admin:referral:trends",
      async () => {
        const startOfYear = moment().startOf("year").toDate();
        const trends = await Referral.aggregate([
          {
            $match: {
              createdAt: { $gte: startOfYear },
            },
          },
          {
            $group: {
              _id: { $month: "$createdAt" },
              count: { $sum: 1 },
            },
          },
          { $sort: { _id: 1 } },
        ]);

        const currentMonth = moment().month(); // 0-indexed month
        const months = moment.monthsShort().slice(0, currentMonth + 1);
        const formattedTrends = months.map((month, index) => {
          const monthData = trends.find((t) => t._id === index + 1);
          return {
            month,
            count: monthData ? monthData.count : 0,
          };
        });

        return formattedTrends;
      },
      300,
    );
  }

  async getMonthlyRevenue() {
    return await CacheManager.wrap(
      "admin:referral:revenue",
      async () => {
        const startOfYear = moment().startOf("year").toDate();

        const revenueData = await Referral.aggregate([
          {
            $match: {
              status: "completed",
              createdAt: { $gte: startOfYear },
            },
          },
          // Join Orders for customers and vendors
          {
            $lookup: {
              from: "orders",
              let: { refId: "$referreeId", refType: "$referreeType" },
              pipeline: [
                {
                  $match: {
                    $expr: {
                      $and: [
                        {
                          $or: [
                            {
                              $and: [
                                { $eq: ["$$refType", "user"] },
                                { $eq: ["$userId", "$$refId"] },
                              ],
                            },
                            {
                              $and: [
                                { $eq: ["$$refType", "vendor"] },
                                { $eq: ["$businessId", "$$refId"] },
                              ],
                            },
                          ],
                        },
                        { $eq: ["$status", "completed"] },
                      ],
                    },
                  },
                },
                { $sort: { createdAt: 1 } },
                { $limit: 1 },
              ],
              as: "orderRevenue",
            },
          },
          // Join Deliveries for drivers
          {
            $lookup: {
              from: "deliveries",
              let: { refId: "$referreeId", refType: "$referreeType" },
              pipeline: [
                {
                  $match: {
                    $expr: {
                      $and: [
                        { $eq: ["$$refType", "driver"] },
                        { $eq: ["$driverId", "$$refId"] },
                        { $eq: ["$completed", true] },
                      ],
                    },
                  },
                },
                { $sort: { createdAt: 1 } },
                { $limit: 1 },
              ],
              as: "deliveryRevenue",
            },
          },
          {
            $project: {
              revenue: {
                $cond: [
                  { $gt: [{ $size: "$orderRevenue" }, 0] },
                  { $arrayElemAt: ["$orderRevenue.total", 0] },
                  {
                    $ifNull: [
                      { $arrayElemAt: ["$deliveryRevenue.price", 0] },
                      0,
                    ],
                  },
                ],
              },
              month: { $month: "$createdAt" },
            },
          },
          {
            $group: {
              _id: "$month",
              revenue: { $sum: "$revenue" },
            },
          },
          { $sort: { _id: 1 } },
        ]);

        const currentMonth = moment().month(); // 0-indexed month
        const months = moment.monthsShort().slice(0, currentMonth + 1);
        return months.map((month, index) => {
          const data = revenueData.find((r) => r._id === index + 1);
          return {
            month,
            revenue: data ? data.revenue : 0,
          };
        });
      },
      300,
    );
  }

  async getRecentActivity(query: any = {}) {
    // Activity feed cache keys are sensitive to filtering (user/status) and pagination (page/limit).
    // Supports pagination via `page` and `limit` query parameters.
    // Supports filtering by program type via `user` and referral status via `status`.
    const { user, status, page = 1, limit = 10 } = query;
    const cacheKey = `admin:referral:activity:${user || "all"}:${status || "all"}:${page}:${limit}`;

    return await CacheManager.wrap(
      cacheKey,
      async () => {
        const match: any = {};
        if (user) {
          const mapping: any = {
            customer: "user",
            rider: "driver",
            vendor: "vendor",
          };
          match.userType = mapping[user.toLowerCase()] || user;
        }

        if (status) {
          match.status = status;
        }

        const pipeline: PipelineStage[] = [
          ...this.getReferralPipeline(match),
          { $sort: { createdAt: -1 } },
        ];

        const aggregate = Referral.aggregate(pipeline).project({
          _id: 1,
          type: { $literal: "referral" },
          title: {
            $cond: {
              if: { $eq: ["$status", "completed"] },
              then: {
                $concat: [
                  { $ifNull: ["$referrer.fullname", "User"] },
                  " received ",
                  "$currency",
                  { $toString: "$earnings" },
                  " reward",
                ],
              },
              else: {
                $concat: [
                  { $ifNull: ["$referrer.fullname", "User"] },
                  " referred ",
                  { $ifNull: ["$referee.fullname", "someone"] },
                ],
              },
            },
          },
          status: "$status",
          createdAt: 1,
        });

        return await Referral.aggregatePaginate(aggregate, { page, limit });
      },
      300,
    );
  }

  async listPrograms() {
    return await CacheManager.wrap(
      "admin:referral:programs",
      async () => {
        const settings = await Settings.findOne().lean();
        const config = settings?.promotionConfig?.default;

        if (!config) return [];

        const programs = [
          {
            key: "customers",
            name: "Customer Referral",
            userType: "Customer",
            dbType: "user",
            config: config.customers,
          },
          {
            key: "riders",
            name: "Rider Referral",
            userType: "Rider",
            dbType: "driver",
            config: config.riders,
          },
          {
            key: "vendors",
            name: "Vendor Referral",
            userType: "Vendor",
            dbType: "vendor",
            config: config.vendors,
          },
        ];

        const results = await Promise.all(
          programs.map(async (p) => {
            const totalReferrals = await Referral.countDocuments({
              userType: p.dbType,
            });

            const referrerAmt = p.config?.referrer?.reward?.amount || 0;
            const refereeAmt = p.config?.referee?.reward?.amount || 0;
            const currency = settings?.general?.currency || "₦";

            let rewardStructure = `${currency}${referrerAmt} Referrer`;
            if (refereeAmt > 0) {
              rewardStructure += ` + ${currency}${refereeAmt} Referee`;
            }

            const status =
              p.config?.referrer?.reward?.enabled ||
              p.config?.referee?.reward?.enabled ||
              p.config?.referrer?.passiveReward?.enabled
                ? "Active"
                : "Inactive";

            return {
              name: p.name,
              userType: p.userType,
              rewardStructure,
              status,
              referrals: totalReferrals,
              conversion: 0,
            };
          }),
        );

        return results;
      },
      300,
    );
  }

  async getProgramDetails(
    userTypeParam: string,
    section: string = "overview",
    query: any = {},
  ) {
    if (!userTypeParam)
      throw new CustomError("User type query (?user=...) is required", 400);

    const mapping: any = {
      customer: { configKey: "customers", dbType: "user" },
      rider: { configKey: "riders", dbType: "driver" },
      vendor: { configKey: "vendors", dbType: "vendor" },
    };

    const map = mapping[userTypeParam.toLowerCase()];
    if (!map) throw new CustomError("Invalid program type", 400);

    if (section === "overview") {
      return await CacheManager.wrap(
        `admin:referral:program:${userTypeParam}:overview`,
        async () => {
          const startOfYear = moment().startOf("year").toDate();
          const settings = await Settings.findOne().lean();
          const config = settings?.promotionConfig?.default?.[map.configKey];

          const stats = await Referral.aggregate([
            {
              $match: {
                userType: map.dbType,
                createdAt: { $gte: startOfYear },
              },
            },
            {
              $group: {
                _id: null,
                totalReferrals: { $sum: 1 },
                completedReferrals: {
                  $sum: { $cond: [{ $eq: ["$status", "completed"] }, 1, 0] },
                },
                totalRewards: { $sum: "$earnings" },
              },
            },
          ]);

          const revenueResult = await Referral.aggregate([
            {
              $match: {
                userType: map.dbType,
                status: "completed",
                createdAt: { $gte: startOfYear },
              },
            },
            {
              $lookup: {
                from: map.dbType === "driver" ? "deliveries" : "orders",
                let: { refId: "$referreeId", refType: "$referreeType" },
                pipeline: [
                  {
                    $match: {
                      $expr: {
                        $and: [
                          {
                            $switch: {
                              branches: [
                                {
                                  case: { $eq: ["$$refType", "user"] },
                                  then: { $eq: ["$userId", "$$refId"] },
                                },
                                {
                                  case: { $eq: ["$$refType", "driver"] },
                                  then: { $eq: ["$driverId", "$$refId"] },
                                },
                                {
                                  case: { $eq: ["$$refType", "vendor"] },
                                  then: { $eq: ["$businessId", "$$refId"] },
                                },
                              ],
                              default: false,
                            },
                          },
                          {
                            $eq: [
                              { $ifNull: ["$completed", "$status"] },
                              map.dbType === "driver" ? true : "completed",
                            ],
                          },
                        ],
                      },
                    },
                  },
                ],
                as: "activity",
              },
            },
            {
              $project: {
                firstActivity: {
                  $arrayElemAt: [
                    {
                      $sortArray: {
                        input: "$activity",
                        sortBy: { createdAt: 1 },
                      },
                    },
                    0,
                  ],
                },
              },
            },
            {
              $group: {
                _id: null,
                revenue: {
                  $sum: {
                    $ifNull: ["$firstActivity.total", "$firstActivity.price"],
                  },
                },
              },
            },
          ]);

          const s = stats[0] || { totalReferrals: 0, totalRewards: 0 };
          const r = revenueResult[0] || { revenue: 0 };

          const performanceTrends = await this.buildPerformanceTrends(
            map.dbType,
          );

          return {
            metrics: {
              totalReferrals: s.totalReferrals,
              conversionRate: 0,
              revenueGenerated: r.revenue,
              rewardIssued: s.totalRewards,
            },
            rules: {
              signupReward: config?.referee?.reward?.amount || 0,
              activationReward: config?.referrer?.reward?.amount || 0,
              passiveEarnings: config?.referrer?.passiveReward?.amount || 0,
              expiryDuration: config?.referrer?.passiveReward?.duration || 0,
              minimumOrderValue:
                config?.referrer?.passiveReward?.threshold || 0,
              rewardCap: "Unlimited",
            },
            performanceTrends,
          };
        },
        300,
      );
    }

    if (section === "activityLog") {
      return await this.getRecentActivity({ user: userTypeParam, ...query });
    }

    throw new CustomError("Invalid section requested", 400);
  }

  async listAllReferrals(query: any) {
    const { page = 1, limit = 10, type, status } = query;

    const match: any = {};
    if (type) match.referreeType = type;
    if (status) match.status = status;

    const pipeline: PipelineStage[] = [
      ...this.getReferralPipeline(match),
      {
        $project: {
          _id: 1,
          status: 1,
          earnings: 1,
          currency: 1,
          createdAt: 1,
          referreeType: 1,
          referrer: 1,
          referee: 1,
        },
      },
      { $sort: { createdAt: -1 } },
    ];

    const aggregate = Referral.aggregate(pipeline);
    return await Referral.aggregatePaginate(aggregate, { page, limit });
  }

  async getReferralDetails(referralId: string, section: string = "overview") {
    const referral = await Referral.findById(referralId);
    if (!referral) throw new CustomError("Referral not found", 404);

    if (section === "overview") {
      const referrer = await this.getEntity(referral.userId, referral.userType);
      const referee = await this.getEntity(
        referral.referreeId,
        referral.referreeType,
      );

      return {
        referral,
        referrer: {
          fullname: referrer?.fullname,
          email: referrer?.email,
          role: referrer?.role || referral.userType,
          level: (referrer as any)?.level,
          ...(referral.userType === "user"
            ? { influencerMode: (referrer as any)?.influencerMode ?? false }
            : {}),
        },
        referredUser: {
          fullname: referee?.fullname,
          email: referee?.email,
          role: referee?.role || referral.referreeType,
          createdAt: referee?.createdAt,
          ...(referral.referreeType === "user"
            ? { influencerMode: (referee as any)?.influencerMode ?? false }
            : {}),
        },
      };
    }

    if (section === "timeline") {
      const logs = await ActivityLog.find({
        "metadata.referralId": new Types.ObjectId(referralId),
      }).sort({ createdAt: 1 });

      const TransactionModel = this.getTransactionModel(referral.userType);
      const transactions = await TransactionModel.find({
        referralId: new Types.ObjectId(referralId),
      }).sort({ createdAt: 1 });

      const timeline: any[] = [];

      timeline.push({
        title: "Invite sent",
        description: `Invite sent to ${referral.code}`,
        status: "info",
        createdAt: referral.createdAt,
      });

      logs.forEach((log) => {
        timeline.push({
          title: log.title,
          description: log.description,
          status: "success",
          createdAt: log.createdAt,
        });
      });

      transactions.forEach((tx) => {
        timeline.push({
          title: "Reward issued",
          description: `${tx.currency}${tx.amount} credited to wallet`,
          status: tx.status === "successful" ? "success" : "pending",
          createdAt: tx.createdAt,
        });
      });

      return timeline.sort(
        (a, b) => b.createdAt.getTime() - a.createdAt.getTime(),
      );
    }

    if (section === "rewards") {
      const TransactionModel = this.getTransactionModel(referral.userType);
      const transactions = await TransactionModel.find({
        referralId: new Types.ObjectId(referralId),
      }).sort({ createdAt: -1 });

      return transactions.map((tx) => ({
        _id: tx._id,
        title: tx.description || "Reward payout",
        amount: tx.amount,
        currency: tx.currency,
        status: tx.status,
        createdAt: tx.createdAt,
      }));
    }

    throw new CustomError("Invalid section requested", 400);
  }

  async getReferralAnalyticsMetrics() {
    return await CacheManager.wrap(
      "admin:referral:analytics:metrics",
      async () => {
        const totalReferrals = await Referral.countDocuments();
        const conversionRate = await this.calculateConversionRate();
        const revenueResult = await Referral.aggregate([
          { $match: { status: "completed" } },
          {
            $lookup: {
              from: "orders",
              let: { refId: "$referreeId", refType: "$referreeType" },
              pipeline: [
                {
                  $match: {
                    $expr: {
                      $and: [
                        {
                          $or: [
                            {
                              $and: [
                                { $eq: ["$$refType", "user"] },
                                { $eq: ["$userId", "$$refId"] },
                              ],
                            },
                            {
                              $and: [
                                { $eq: ["$$refType", "vendor"] },
                                { $eq: ["$businessId", "$$refId"] },
                              ],
                            },
                          ],
                        },
                        { $eq: ["$status", "completed"] },
                      ],
                    },
                  },
                },
                { $sort: { createdAt: 1 } },
                { $limit: 1 },
              ],
              as: "orderRevenue",
            },
          },
          {
            $lookup: {
              from: "deliveries",
              let: { refId: "$referreeId", refType: "$referreeType" },
              pipeline: [
                {
                  $match: {
                    $expr: {
                      $and: [
                        { $eq: ["$$refType", "driver"] },
                        { $eq: ["$driverId", "$$refId"] },
                        { $eq: ["$completed", true] },
                      ],
                    },
                  },
                },
                { $sort: { createdAt: 1 } },
                { $limit: 1 },
              ],
              as: "deliveryRevenue",
            },
          },
          {
            $project: {
              revenue: {
                $cond: [
                  { $gt: [{ $size: "$orderRevenue" }, 0] },
                  { $arrayElemAt: ["$orderRevenue.total", 0] },
                  {
                    $ifNull: [
                      { $arrayElemAt: ["$deliveryRevenue.price", 0] },
                      0,
                    ],
                  },
                ],
              },
            },
          },
          {
            $group: {
              _id: null,
              totalRevenue: { $sum: "$revenue" },
            },
          },
        ]);
        const revenueGenerated = revenueResult[0]?.totalRevenue || 0;

        return {
          totalReferrals,
          conversionRate,
          activationRate: 0,
          revenueGenerated,
        };
      },
      300,
    );
  }

  async analyticsCharts() {
    return await CacheManager.wrap(
      "admin:referral:analytics:charts",
      async () => {
        const [conversionFunnel, revenueAttribution] = await Promise.all([
          this.buildConversionFunnel(),
          this.buildRevenueAttribution(),
        ]);
        return { conversionFunnel, revenueAttribution };
      },
      300,
    );
  }

  async getReferralAnalyticsUserPerformance() {
    return await CacheManager.wrap(
      "admin:referral:analytics:user-performance",
      async () => {
        const startOfYear = moment().startOf("year").toDate();
        const currentMonth = moment().month(); // 0-indexed month
        const months = moment.monthsShort().slice(0, currentMonth + 1);

        const typePerformanceData = await Referral.aggregate([
          {
            $match: {
              createdAt: { $gte: startOfYear },
            },
          },
          {
            $lookup: {
              from: "orders",
              let: { refId: "$referreeId", refType: "$referreeType" },
              pipeline: [
                {
                  $match: {
                    $expr: {
                      $and: [
                        {
                          $or: [
                            {
                              $and: [
                                { $eq: ["$$refType", "user"] },
                                { $eq: ["$userId", "$$refId"] },
                              ],
                            },
                            {
                              $and: [
                                { $eq: ["$$refType", "vendor"] },
                                { $eq: ["$businessId", "$$refId"] },
                              ],
                            },
                          ],
                        },
                        { $eq: ["$status", "completed"] },
                      ],
                    },
                  },
                },
                { $sort: { createdAt: 1 } },
                { $limit: 1 },
              ],
              as: "orderRevenue",
            },
          },
          {
            $lookup: {
              from: "deliveries",
              let: { refId: "$referreeId", refType: "$referreeType" },
              pipeline: [
                {
                  $match: {
                    $expr: {
                      $and: [
                        { $eq: ["$$refType", "driver"] },
                        { $eq: ["$driverId", "$$refId"] },
                        { $eq: ["$completed", true] },
                      ],
                    },
                  },
                },
                { $sort: { createdAt: 1 } },
                { $limit: 1 },
              ],
              as: "deliveryRevenue",
            },
          },
          {
            $project: {
              type: "$referreeType",
              month: { $month: "$createdAt" },
              revenue: {
                $cond: [
                  { $eq: ["$status", "completed"] },
                  {
                    $cond: [
                      { $gt: [{ $size: "$orderRevenue" }, 0] },
                      { $arrayElemAt: ["$orderRevenue.total", 0] },
                      {
                        $ifNull: [
                          { $arrayElemAt: ["$deliveryRevenue.price", 0] },
                          0,
                        ],
                      },
                    ],
                  },
                  0,
                ],
              },
            },
          },
          {
            $group: {
              _id: { month: "$month", type: "$type" },
              count: { $sum: 1 },
              revenue: { $sum: "$revenue" },
            },
          },
        ]);

        return months.map((month, index) => {
          const findData = (type: string) =>
            typePerformanceData.find(
              (d) => d._id.month === index + 1 && d._id.type === type,
            );

          const customer = findData("user");
          const rider = findData("driver");
          const vendor = findData("vendor");

          return {
            month,
            customers: {
              referrals: customer?.count || 0,
              revenue: customer?.revenue || 0,
            },
            riders: {
              referrals: rider?.count || 0,
              revenue: rider?.revenue || 0,
            },
            vendors: {
              referrals: vendor?.count || 0,
              revenue: vendor?.revenue || 0,
            },
          };
        });
      },
      300,
    );
  }

  async getReferralAnalyticsLeaderboard() {
    return await CacheManager.wrap(
      "admin:referral:analytics:leaderboard",
      async () => {
        const leaderboardData = await Referral.aggregate([
          {
            $group: {
              _id: { userId: "$userId", userType: "$userType" },
              referrals: { $sum: 1 },
              conversions: {
                $sum: { $cond: [{ $eq: ["$status", "completed"] }, 1, 0] },
              },
            },
          },
          { $sort: { referrals: -1 } },
          { $limit: 15 },
        ]);

        const leaderboard = await Promise.all(
          ["user", "driver", "vendor"].map(async (type) => {
            const topForType = leaderboardData.filter(
              (d) => d._id.userType === type,
            );
            const enriched = await Promise.all(
              topForType.slice(0, 5).map(async (d) => {
                const entity = await this.getEntity(d._id.userId, type);
                return {
                  name:
                    (entity as any)?.fullname ||
                    (entity as any)?.name ||
                    "Unknown",
                  referrals: d.referrals,
                  conversions: d.conversions,
                  revenue: 0,
                };
              }),
            );
            return {
              type:
                type === "user"
                  ? "customers"
                  : type === "driver"
                    ? "riders"
                    : "vendors",
              data: enriched,
            };
          }),
        );

        return Object.fromEntries(leaderboard.map((l) => [l.type, l.data]));
      },
      300,
    );
  }

  async exportReferralsAsCSV(query: any) {
    const { type, status } = query;
    const match: any = {};
    if (type) match.referreeType = type;
    if (status) match.status = status;

    const pipeline: PipelineStage[] = [
      ...this.getReferralPipeline(match),
      { $sort: { createdAt: -1 } },
    ];

    const referrals = await Referral.aggregate(pipeline);

    if (!referrals || referrals.length === 0) {
      return { csv: "", filename: "referrals.csv" };
    }

    const fields = [
      { label: "Referral ID", value: "_id" },
      {
        label: "Referrer Name",
        value: (row: any) => row.referrer?.fullname || "",
      },
      {
        label: "Referrer Email",
        value: (row: any) => row.referrer?.email || "",
      },
      {
        label: "Referee Name",
        value: (row: any) => row.referee?.fullname || "",
      },
      { label: "Referee Email", value: (row: any) => row.referee?.email || "" },
      { label: "Type", value: "referreeType" },
      { label: "Status", value: "status" },
      {
        label: "Earnings",
        value: (row: any) => `${row.currency}${row.earnings}`,
      },
      {
        label: "Date",
        value: (row: any) =>
          row.createdAt ? moment(row.createdAt).toISOString() : "",
      },
    ];

    try {
      const parser = new Parser({ fields: fields.map((f) => f.label) });
      const mapped = referrals.map((row: any) => {
        const out: Record<string, any> = {};
        for (const field of fields) {
          const val =
            typeof field.value === "function"
              ? field.value(row)
              : (row as any)[field.value];
          out[field.label] = val ?? "";
        }
        return out;
      });
      const csv = parser.parse(mapped);
      return {
        csv,
        filename: `referrals_${ENV.NODE_ENV}_${moment().format("YYYYMMDD_HHmmss")}.csv`,
      };
    } catch (err) {
      throw new CustomError("Failed to export referrals as CSV", 500);
    }
  }

  private getReferralPipeline(match: any): PipelineStage[] {
    return [
      { $match: match },
      // Join Referrer
      {
        $lookup: {
          from: "users",
          localField: "userId",
          foreignField: "_id",
          as: "referrerUser",
        },
      },
      {
        $lookup: {
          from: "drivers",
          localField: "userId",
          foreignField: "_id",
          as: "referrerDriver",
        },
      },
      {
        $lookup: {
          from: "vendors",
          localField: "userId",
          foreignField: "_id",
          as: "referrerVendor",
        },
      },
      {
        $lookup: {
          from: "businesses",
          localField: "userId",
          foreignField: "_id",
          as: "referrerBusiness",
        },
      },
      // Join Referee
      {
        $lookup: {
          from: "users",
          localField: "referreeId",
          foreignField: "_id",
          as: "refereeUser",
        },
      },
      {
        $lookup: {
          from: "drivers",
          localField: "referreeId",
          foreignField: "_id",
          as: "refereeDriver",
        },
      },
      {
        $lookup: {
          from: "vendors",
          localField: "referreeId",
          foreignField: "_id",
          as: "refereeVendor",
        },
      },
      {
        $lookup: {
          from: "businesses",
          localField: "referreeId",
          foreignField: "_id",
          as: "refereeBusiness",
        },
      },
      {
        $addFields: {
          referrerTemp: {
            $switch: {
              branches: [
                {
                  case: { $gt: [{ $size: "$referrerUser" }, 0] },
                  then: { $arrayElemAt: ["$referrerUser", 0] },
                },
                {
                  case: { $gt: [{ $size: "$referrerDriver" }, 0] },
                  then: { $arrayElemAt: ["$referrerDriver", 0] },
                },
                {
                  case: { $gt: [{ $size: "$referrerVendor" }, 0] },
                  then: { $arrayElemAt: ["$referrerVendor", 0] },
                },
                {
                  case: { $gt: [{ $size: "$referrerBusiness" }, 0] },
                  then: { $arrayElemAt: ["$referrerBusiness", 0] },
                },
              ],
              default: {},
            },
          },
          refereeTemp: {
            $switch: {
              branches: [
                {
                  case: { $gt: [{ $size: "$refereeUser" }, 0] },
                  then: { $arrayElemAt: ["$refereeUser", 0] },
                },
                {
                  case: { $gt: [{ $size: "$refereeDriver" }, 0] },
                  then: { $arrayElemAt: ["$refereeDriver", 0] },
                },
                {
                  case: { $gt: [{ $size: "$refereeVendor" }, 0] },
                  then: { $arrayElemAt: ["$refereeVendor", 0] },
                },
                {
                  case: { $gt: [{ $size: "$refereeBusiness" }, 0] },
                  then: { $arrayElemAt: ["$refereeBusiness", 0] },
                },
              ],
              default: {},
            },
          },
        },
      },
      {
        $addFields: {
          referrer: {
            fullname: {
              $ifNull: ["$referrerTemp.fullname", "$referrerTemp.name"],
            },
            email: "$referrerTemp.email",
            profilePicture: {
              $ifNull: [
                "$referrerTemp.profilePicture",
                "$referrerTemp.logoUrl",
              ],
            },
            role: "$referrerTemp.role",
            influencerMode: {
              $cond: {
                if: { $in: ["$userType", ["user", "customer"]] },
                then: { $ifNull: ["$referrerTemp.influencerMode", false] },
                else: "$$REMOVE",
              },
            },
          },
          referee: {
            fullname: {
              $ifNull: ["$refereeTemp.fullname", "$refereeTemp.name"],
            },
            email: "$refereeTemp.email",
            profilePicture: {
              $ifNull: ["$refereeTemp.profilePicture", "$refereeTemp.logoUrl"],
            },
            role: "$refereeTemp.role",
            influencerMode: {
              $cond: {
                if: { $in: ["$referreeType", ["user", "customer"]] },
                then: { $ifNull: ["$refereeTemp.influencerMode", false] },
                else: "$$REMOVE",
              },
            },
          },
        },
      },
    ];
  }

  private async getEntity(id: any, type: string) {
    if (type === "user" || type === "customer") return await User.findById(id);
    if (type === "driver" || type === "rider") return await Driver.findById(id);
    if (type === "vendor" || type === "business") {
      const biz = await Business.findById(id);
      if (biz) return biz;
      return await Vendor.findById(id);
    }
    return null;
  }

  private async getActiveProgramsCount() {
    const settings = await Settings.findOne().lean();
    const config = settings?.promotionConfig?.default;
    if (!config) return 0;

    let count = 0;
    const keys = ["customers", "riders", "vendors"];
    keys.forEach((key) => {
      const p = (config as any)[key];
      if (p) {
        count++;
      }
    });
    return count;
  }

  private async calculateConversionRate() {
    const totalReferrals = await Referral.countDocuments();
    const completedReferrals = await Referral.countDocuments({
      status: "completed",
    });
    return totalReferrals > 0
      ? Number(((completedReferrals / totalReferrals) * 100).toFixed(2))
      : 0;
  }

  private async buildConversionFunnel() {
    const [invitesSent, signups, rewardsIssued] = await Promise.all([
      Referral.countDocuments(),
      Referral.countDocuments({ referreeId: { $exists: true, $ne: null } }),
      Referral.countDocuments({ earnings: { $gt: 0 } }),
    ]);

    const activationResult = await Referral.aggregate([
      { $match: { status: "completed" } },
      {
        $lookup: {
          from: "orders",
          let: { refId: "$referreeId", refType: "$referreeType" },
          pipeline: [
            {
              $match: {
                $expr: {
                  $and: [
                    {
                      $or: [
                        {
                          $and: [
                            { $eq: ["$$refType", "user"] },
                            { $eq: ["$userId", "$$refId"] },
                          ],
                        },
                        {
                          $and: [
                            { $eq: ["$$refType", "vendor"] },
                            { $eq: ["$businessId", "$$refId"] },
                          ],
                        },
                      ],
                    },
                    { $eq: ["$status", "completed"] },
                  ],
                },
              },
            },
            { $limit: 1 },
          ],
          as: "orderActivity",
        },
      },
      {
        $lookup: {
          from: "deliveries",
          let: { refId: "$referreeId", refType: "$referreeType" },
          pipeline: [
            {
              $match: {
                $expr: {
                  $and: [
                    { $eq: ["$$refType", "driver"] },
                    { $eq: ["$driverId", "$$refId"] },
                    { $eq: ["$completed", true] },
                  ],
                },
              },
            },
            { $limit: 1 },
          ],
          as: "deliveryActivity",
        },
      },
      {
        $match: {
          $expr: {
            $gt: [
              {
                $add: [
                  { $size: "$orderActivity" },
                  { $size: "$deliveryActivity" },
                ],
              },
              0,
            ],
          },
        },
      },
      { $count: "total" },
    ]);

    const activations = activationResult[0]?.total || 0;

    const toRate = (a: number, b: number) =>
      b > 0 ? Number(((a / b) * 100).toFixed(1)) : 0;

    return {
      stages: [
        {
          label: "Invites Sent",
          count: invitesSent,
          conversionToNext: toRate(signups, invitesSent),
        },
        {
          label: "Signups",
          count: signups,
          conversionToNext: toRate(activations, signups),
        },
        {
          label: "Activations",
          count: activations,
          conversionToNext: toRate(rewardsIssued, activations),
        },
        {
          label: "Rewards Issued",
          count: rewardsIssued,
          conversionToNext: null,
        },
      ],
    };
  }

  private async buildRevenueAttribution() {
    const startOfYear = moment().startOf("year").toDate();

    const revenueData = await Referral.aggregate([
      {
        $match: {
          status: "completed",
          createdAt: { $gte: startOfYear },
        },
      },
      {
        $lookup: {
          from: "orders",
          let: { refId: "$referreeId", refType: "$referreeType" },
          pipeline: [
            {
              $match: {
                $expr: {
                  $and: [
                    {
                      $or: [
                        {
                          $and: [
                            { $eq: ["$$refType", "user"] },
                            { $eq: ["$userId", "$$refId"] },
                          ],
                        },
                        {
                          $and: [
                            { $eq: ["$$refType", "vendor"] },
                            { $eq: ["$businessId", "$$refId"] },
                          ],
                        },
                      ],
                    },
                    { $eq: ["$status", "completed"] },
                  ],
                },
              },
            },
            { $sort: { createdAt: 1 } },
            { $limit: 1 },
          ],
          as: "orderRevenue",
        },
      },
      {
        $lookup: {
          from: "deliveries",
          let: { refId: "$referreeId", refType: "$referreeType" },
          pipeline: [
            {
              $match: {
                $expr: {
                  $and: [
                    { $eq: ["$$refType", "driver"] },
                    { $eq: ["$driverId", "$$refId"] },
                    { $eq: ["$completed", true] },
                  ],
                },
              },
            },
            { $sort: { createdAt: 1 } },
            { $limit: 1 },
          ],
          as: "deliveryRevenue",
        },
      },
      {
        $project: {
          referreeType: 1,
          month: { $month: "$createdAt" },
          revenue: {
            $cond: [
              { $gt: [{ $size: "$orderRevenue" }, 0] },
              { $arrayElemAt: ["$orderRevenue.total", 0] },
              {
                $ifNull: [{ $arrayElemAt: ["$deliveryRevenue.price", 0] }, 0],
              },
            ],
          },
        },
      },
      {
        $group: {
          _id: { month: "$month", type: "$referreeType" },
          revenue: { $sum: "$revenue" },
        },
      },
    ]);

    const currentMonth = moment().month();
    const months = moment.monthsShort().slice(0, currentMonth + 1);

    return months.map((month, index) => {
      const find = (type: string) =>
        revenueData.find(
          (d) => d._id.month === index + 1 && d._id.type === type,
        );

      return {
        month,
        customers: find("user")?.revenue || 0,
        riders: find("driver")?.revenue || 0,
        vendors: find("vendor")?.revenue || 0,
      };
    });
  }

  private getTransactionModel(userType: string): any {
    if (userType === "driver" || userType === "rider") return DriverTransaction;
    if (userType === "vendor" || userType === "business")
      return VendorTransaction;
    return Transaction;
  }

  /**
   * Builds a weekly performance trend for a given program type.
   * Returns the last `weeksBack` weeks (default 12) with:
   *  - signups:     number of referrals created that week (referee signed up)
   *  - activations: number of referrals completed that week (referee activated)
   *
   * X-axis: week label (ISO week, e.g. "W18 2025")
   * Y-axis: occurrence count
   * Series: Referral Sign-ups & Activations
   */
  private async buildPerformanceTrends(
    dbType: string,
    weeksBack: number = 12,
  ): Promise<
    {
      week: string;
      weekStart: string;
      signups: number;
      activations: number;
    }[]
  > {
    const startDate = moment()
      .subtract(weeksBack - 1, "weeks")
      .startOf("isoWeek")
      .toDate();

    // Run both aggregations in parallel
    const [signupData, activationData] = await Promise.all([
      // Signups: count referrals created each ISO week
      Referral.aggregate([
        {
          $match: {
            userType: dbType,
            createdAt: { $gte: startDate },
          },
        },
        {
          $group: {
            _id: {
              year: { $isoWeekYear: "$createdAt" },
              week: { $isoWeek: "$createdAt" },
            },
            count: { $sum: 1 },
          },
        },
        { $sort: { "_id.year": 1, "_id.week": 1 } },
      ]),

      // Activations: completed referrals grouped by their completion week
      Referral.aggregate([
        {
          $match: {
            userType: dbType,
            status: "completed",
            updatedAt: { $gte: startDate },
          },
        },
        {
          $group: {
            _id: {
              year: { $isoWeekYear: "$updatedAt" },
              week: { $isoWeek: "$updatedAt" },
            },
            count: { $sum: 1 },
          },
        },
        { $sort: { "_id.year": 1, "_id.week": 1 } },
      ]),
    ]);

    // Build a lookup map: "YYYY-WW" -> count
    const signupMap = new Map<string, number>();
    for (const d of signupData) {
      signupMap.set(`${d._id.year}-${d._id.week}`, d.count);
    }

    const activationMap = new Map<string, number>();
    for (const d of activationData) {
      activationMap.set(`${d._id.year}-${d._id.week}`, d.count);
    }

    // Generate all week slots from startDate to now
    const result: {
      week: string;
      weekStart: string;
      signups: number;
      activations: number;
    }[] = [];

    for (let i = 0; i < weeksBack; i++) {
      const weekMoment = moment(startDate).add(i, "weeks");
      const year = weekMoment.isoWeekYear();
      const week = weekMoment.isoWeek();
      const key = `${year}-${week}`;

      result.push({
        week: `W${week} ${year}`,
        weekStart: weekMoment.startOf("isoWeek").toISOString(),
        signups: signupMap.get(key) ?? 0,
        activations: activationMap.get(key) ?? 0,
      });
    }

    return result;
  }
}

const AdminReferralService = new AdminReferral();
export default AdminReferralService;
