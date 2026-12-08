import { PipelineStage } from "mongoose";
import Order from "../../../models/Order.model";
import User from "../../../models/User.model";
import Driver from "../../../models/Driver.model";
import Business from "../../../models/Business.model";
import Vendor from "../../../models/Vendor.model";
import Outlet from "../../../models/Outlet.model";
import Transaction from "../../../models/Transactions.model";
import PlatformTransaction from "../../../models/PlatformTransactions.model";
import VendorTransaction from "../../../models/VendorTransaction.model";
import DriverTransaction from "../../../models/DriverTransaction.model";
import SupportTicket from "../../../models/SupportTicket.model";
import { AdminServiceImpl } from "../admin.service";
import {
  AnalyticsDateRange,
  AnalyticsPeriod,
} from "@/api/v1/types/analytics.type";
import {
  ANALYTICS_TIMEZONE,
  getDateRange,
} from "../../../utils/analytics/analytics.utils";
import {
  // COMMISSION_SPLIT,
  RESOLVED_STATUSES,
  TOP_RIDER_LIMIT,
} from "./analytics.constants";
import {
  buildDateMatch,
  buildOrderMatch,
  buildTicketMatch,
  buildTransactionMatch,
  getDriverReferenceExpression,
  resolveHealthStatus,
  weeksBetween,
} from "./analytics.helper";
import {
  AnalyticsReport,
  CustomerInsightsReport,
  FinancialOverview,
  OrderPerformanceMetrics,
  OverviewMetrics,
  RiderPerformanceReport,
  SupportAndDisputesOverview,
} from "./analytics.types";

export type AdminAnalyticsPeriod = AnalyticsPeriod | "year" | "all";

const ORDER_COLLECTION = Order.collection?.collectionName ?? "orders";
const VENDOR_COLLECTION = Vendor.collection?.collectionName ?? "vendors";
const OUTLET_COLLECTION = Outlet.collection?.collectionName ?? "outlets";
const DRIVER_COLLECTION = Driver.collection?.collectionName ?? "drivers";

class AdminAnalyticsServiceImpl extends AdminServiceImpl {
  async getAnalyticsReport(opts?: {
    period?: AdminAnalyticsPeriod;
  }): Promise<AnalyticsReport> {
    const range = this.resolveDateRange(opts?.period);

    const [
      overview,
      orderPerformance,
      financials,
      customerInsights,
      riderPerformance,
      supportAndDisputes,
    ] = await Promise.all([
      this.buildOverviewMetrics(range),
      this.buildOrderPerformance(range),
      this.buildFinancialOverview(range),
      this.buildCustomerInsights(range),
      this.buildRiderPerformance(range),
      this.buildSupportAndDisputes(range),
    ]);

    return {
      overview,
      orderPerformance,
      financials,
      customerInsights,
      riderPerformance,
      supportAndDisputes,
    };
  }

  private resolveDateRange(
    period?: AdminAnalyticsPeriod,
  ): AnalyticsDateRange | undefined {
    if (!period || period === "all") {
      return undefined;
    }

    if (period === "year") {
      const now = new Date();
      const start = new Date(now.getFullYear(), 0, 1, 0, 0, 0, 0);
      return { start, end: now };
    }

    if (["today", "week", "month"].includes(period)) {
      return getDateRange(period as AnalyticsPeriod, ANALYTICS_TIMEZONE);
    }

    return undefined;
  }

  private withDateMatch(
    condition: Record<string, any>,
    range?: AnalyticsDateRange,
  ) {
    return { ...condition, ...buildDateMatch(range) };
  }

  // overview logic
  private async buildOverviewMetrics(
    range?: AnalyticsDateRange,
  ): Promise<OverviewMetrics> {
    const match = buildOrderMatch(range);
    const driverExpression = getDriverReferenceExpression();

    const overviewPipeline: PipelineStage[] = [
      { $match: match },
      {
        $facet: {
          totalOrders: [{ $count: "count" }],
          // revenue: [
          //   {
          //     $match: {
          //       status: "completed",
          //       "payment.status": "successful",
          //     },
          //   },
          //   {
          //     $group: {
          //       _id: null,
          //       total: { $sum: "$payment.amount" },
          //     },
          //   },
          // ],
          activeCustomers: [
            {
              $match: {
                status: "completed",
                userId: { $ne: null },
              },
            },
            { $group: { _id: "$userId" } },
            { $count: "count" },
          ],
          activeRiders: [
            { $match: { status: "completed" } },
            { $addFields: { driverRef: driverExpression } },
            { $match: { driverRef: { $ne: null } } },
            { $group: { _id: "$driverRef" } },
            { $count: "count" },
          ],
        },
      },
    ];

    const revenuePipeline: PipelineStage[] = [
      {
        $match: {
          ...buildTransactionMatch(range),
          transactionType: "credit",
          status: "successful",
        },
      },
      {
        $group: {
          _id: null,
          total: { $sum: "$netAmount" },
        },
      },
    ];

    const [[facets], activeVendors, revenueAgg] = await Promise.all([
      Order.aggregate(overviewPipeline),
      this.countActiveVendors(range),
      PlatformTransaction.aggregate(revenuePipeline),
    ]);

    const totalOrders = facets?.totalOrders?.[0]?.count ?? 0;
    // const totalRevenue = facets?.revenue?.[0]?.total ?? 0;
    const totalRevenue = revenueAgg?.[0]?.total ?? 0;
    const activeCustomers = facets?.activeCustomers?.[0]?.count ?? 0;
    const activeRiders = facets?.activeRiders?.[0]?.count ?? 0;

    return {
      totalOrders,
      activeCustomers,
      activeRiders,
      activeVendors,
      totalRevenue,
    };
  }

  // come back to this, chart is not charting
  private async buildOrderPerformance(
    range?: AnalyticsDateRange,
  ): Promise<OrderPerformanceMetrics> {
    const match = buildOrderMatch(range);

    const pipeline: PipelineStage[] = [
      { $match: match },
      {
        $facet: {
          summary: [
            {
              $project: {
                status: 1,
                paymentStatus: "$payment.status",
                timeline: { $ifNull: ["$timeline", []] },
              },
            },
            {
              $addFields: {
                pickupEvent: {
                  $first: {
                    $filter: {
                      input: "$timeline",
                      as: "event",
                      cond: {
                        $eq: ["$$event.status", "rider:picked-up-order"],
                      },
                    },
                  },
                },
                completionEvent: {
                  $first: {
                    $filter: {
                      input: "$timeline",
                      as: "event",
                      cond: { $eq: ["$$event.status", "completed"] },
                    },
                  },
                },
              },
            },
            {
              $addFields: {
                deliveryDurationMs: {
                  $cond: [
                    {
                      $and: [
                        { $ifNull: ["$pickupEvent.timestamp", false] },
                        { $ifNull: ["$completionEvent.timestamp", false] },
                      ],
                    },
                    {
                      $subtract: [
                        "$completionEvent.timestamp",
                        "$pickupEvent.timestamp",
                      ],
                    },
                    null,
                  ],
                },
              },
            },
            {
              $group: {
                _id: null,
                total: { $sum: 1 },
                completed: {
                  $sum: { $cond: [{ $eq: ["$status", "completed"] }, 1, 0] },
                },
                canceled: {
                  $sum: { $cond: [{ $eq: ["$status", "canceled"] }, 1, 0] },
                },
                failed: {
                  $sum: {
                    $cond: [{ $eq: ["$paymentStatus", "failed"] }, 1, 0],
                  },
                },
                deliveryDurationSum: {
                  $sum: {
                    $cond: [
                      { $ifNull: ["$deliveryDurationMs", false] },
                      "$deliveryDurationMs",
                      0,
                    ],
                  },
                },
                samples: {
                  $sum: {
                    $cond: [{ $ifNull: ["$deliveryDurationMs", false] }, 1, 0],
                  },
                },
              },
            },
          ],
          dailyPerformance: [
            {
              $group: {
                _id: { dayOfWeek: { $dayOfWeek: "$createdAt" } },
                total: { $sum: 1 },
                completed: {
                  $sum: { $cond: [{ $eq: ["$status", "completed"] }, 1, 0] },
                },
                failed: {
                  $sum: {
                    $cond: [{ $eq: ["$payment.status", "failed"] }, 1, 0],
                  },
                },
              },
            },
            {
              $project: {
                _id: 0,
                dayOfWeek: "$_id.dayOfWeek",
                total: 1,
                completed: 1,
                failed: 1,
              },
            },
            { $sort: { dayOfWeek: 1 } },
          ],
        },
      },
    ];

    const [result] = await Order.aggregate<{
      summary: Array<{
        total?: number;
        completed?: number;
        canceled?: number;
        failed?: number;
        deliveryDurationSum?: number;
        samples?: number;
      }>;
      dailyPerformance: Array<{
        dayOfWeek: number;
        total: number;
        completed: number;
        failed: number;
      }>;
    }>(pipeline);

    const summary = result?.summary?.[0] ?? {};
    const totals = {
      total: summary.total ?? 0,
      completed: summary.completed ?? 0,
      canceled: summary.canceled ?? 0,
      failed: summary.failed ?? 0,
    };

    const successRate = totals.total
      ? Number(((totals.completed / totals.total) * 100).toFixed(2))
      : 0;
    const averageDeliveryTimeMinutes = summary.samples
      ? Number(
          (
            (summary.deliveryDurationSum ?? 0) /
            summary.samples /
            60000
          ).toFixed(2),
        )
      : 0;

    const dailyPerformance = result?.dailyPerformance ?? [];

    return {
      totals,
      successRate,
      averageDeliveryTimeMinutes,
      dailyPerformance,
    };
  }

  private async buildFinancialOverview(
    range?: AnalyticsDateRange,
  ): Promise<FinancialOverview> {
    const [netRevenue, refunds, payouts] = await Promise.all([
      this.aggregateNetRevenue(range),
      this.aggregateRefunds(range),
      this.computePayoutBreakdown(range),
    ]);

    // const {
    //   vendors = netRevenue * COMMISSION_SPLIT.vendors,
    //   riders = netRevenue * COMMISSION_SPLIT.riders,
    // } = payouts;

    // const revenueDistribution = {
    //   platform: {
    //     amount: Number((netRevenue * COMMISSION_SPLIT.platform).toFixed(2)),
    //     rate: COMMISSION_SPLIT.platform,
    //   },
    //   vendors: {
    //     amount: Number(vendors.toFixed(2)),
    //     rate: COMMISSION_SPLIT.vendors,
    //   },
    //   riders: {
    //     amount: Number(riders.toFixed(2)),
    //     rate: COMMISSION_SPLIT.riders,
    //   },
    // };

    const vendors = payouts?.vendors ?? 0;
    const riders = payouts?.riders ?? 0;
    const platformAmount = Number(netRevenue.toFixed(2));
    const totalDistribution = platformAmount + vendors + riders;
    const resolveRate = (amount: number) =>
      totalDistribution
        ? Number(((amount / totalDistribution) * 100).toFixed(2))
        : 0;

    const revenueDistribution = {
      platform: {
        amount: platformAmount,
        percentage: resolveRate(platformAmount),
      },
      vendors: {
        amount: Number(vendors.toFixed(2)),
        percentage: resolveRate(vendors),
      },
      riders: {
        amount: Number(riders.toFixed(2)),
        percentage: resolveRate(riders),
      },
    };

    return {
      netRevenue,
      refunds,
      payouts: {
        vendors,
        riders,
        total: vendors + riders,
      },
      revenueDistribution,
    };
  }

  private async buildCustomerInsights(
    range?: AnalyticsDateRange,
  ): Promise<CustomerInsightsReport> {
    const userMatch = this.withDateMatch({ role: "customer" }, range);

    const newSignupsPromise = User.aggregate<{ count: number }>([
      { $match: userMatch },
      { $count: "count" },
    ]);

    const spendStatsPromise = Order.aggregate<{
      totalRevenue?: number;
      activeCustomers?: number;
      returningUsers?: number;
    }>([
      {
        $match: {
          ...buildOrderMatch(range),
          status: "completed",
          userId: { $ne: null },
          "payment.status": "successful",
        },
      },
      {
        $group: {
          _id: "$userId",
          spend: { $sum: "$payment.amount" },
          orders: { $sum: 1 },
        },
      },
      {
        $group: {
          _id: null,
          totalRevenue: { $sum: "$spend" },
          activeCustomers: { $sum: 1 },
          returningUsers: {
            $sum: { $cond: [{ $gt: ["$orders", 1] }, 1, 0] },
          },
        },
      },
    ]);

    const ticketRefundsPromise = SupportTicket.aggregate<{ count: number }>([
      {
        $match: this.withDateMatch({ category: "order" }, range),
      },
      { $count: "count" },
    ]);

    const transactionRefundsPromise = Transaction.aggregate<{ count: number }>([
      {
        $match: {
          ...buildTransactionMatch(range),
          userTransactionType: "refund",
          status: "successful",
        },
      },
      { $count: "count" },
    ]);

    const topLocationsPromise = Order.aggregate<{
      location: string;
      orderCount: number;
    }>([
      {
        $match: {
          ...buildOrderMatch(range),
          status: "completed",
        },
      },
      {
        $lookup: {
          from: OUTLET_COLLECTION,
          localField: "outletId",
          foreignField: "_id",
          as: "outlet",
        },
      },
      { $addFields: { outlet: { $arrayElemAt: ["$outlet", 0] } } },
      {
        $project: {
          location: {
            $ifNull: [
              "$dropoff.city",
              {
                $ifNull: [
                  "$outlet.location.city",
                  { $ifNull: ["$dropoff.state", "Unknown"] },
                ],
              },
            ],
          },
        },
      },
      {
        $group: {
          _id: "$location",
          orderCount: { $sum: 1 },
        },
      },
      { $project: { _id: 0, location: "$_id", orderCount: 1 } },
      { $sort: { orderCount: -1 } },
      { $limit: 5 },
    ]);

    const [
      signupDocArr,
      spendStatsArr,
      ticketRefundsArr,
      transactionRefundsArr,
      topLocations,
    ] = await Promise.all([
      newSignupsPromise,
      spendStatsPromise,
      ticketRefundsPromise,
      transactionRefundsPromise,
      topLocationsPromise,
    ]);

    const newSignups = signupDocArr?.[0]?.count ?? 0;
    const spendStats = spendStatsArr?.[0];
    const activeCustomers = spendStats?.activeCustomers ?? 0;
    const totalRevenue = spendStats?.totalRevenue ?? 0;
    const returningUsers = spendStats?.returningUsers ?? 0;
    const averageSpendPerUser = activeCustomers
      ? Number((totalRevenue / activeCustomers).toFixed(2))
      : 0;

    const ticketsCount = ticketRefundsArr?.[0]?.count ?? 0;
    const transactionCount = transactionRefundsArr?.[0]?.count ?? 0;
    const refundRequests: CustomerInsightsReport["refundRequests"] = {
      tickets: ticketsCount,
      transactions: transactionCount,
      total: ticketsCount + transactionCount,
    };

    return {
      newSignups,
      returningUsers,
      averageSpendPerUser,
      refundRequests,
      topLocations,
    };
  }

  private async buildRiderPerformance(
    range?: AnalyticsDateRange,
  ): Promise<RiderPerformanceReport> {
    const match = {
      ...buildOrderMatch(range),
      status: "completed",
    };
    const driverExpression = getDriverReferenceExpression();

    const pipeline: PipelineStage[] = [
      { $match: match },
      { $addFields: { driverRef: driverExpression } },
      { $match: { driverRef: { $ne: null } } },
      {
        $facet: {
          riderActivity: [
            {
              $group: {
                _id: null,
                totalTrips: { $sum: 1 },
                firstTripAt: { $min: "$createdAt" },
                lastTripAt: { $max: "$createdAt" },
                riderSet: { $addToSet: "$driverRef" },
              },
            },
            {
              $project: {
                _id: 0,
                totalTrips: 1,
                firstTripAt: 1,
                lastTripAt: 1,
                activeRiders: { $size: "$riderSet" },
              },
            },
          ],
          topRiders: [
            {
              $group: {
                _id: "$driverRef",
                trips: { $sum: 1 },
                lastTripAt: { $max: "$createdAt" },
              },
            },
            { $sort: { trips: -1, lastTripAt: -1 } },
            { $limit: TOP_RIDER_LIMIT },
            {
              $lookup: {
                from: DRIVER_COLLECTION,
                localField: "_id",
                foreignField: "_id",
                as: "driver",
              },
            },
            {
              $project: {
                driver: { $arrayElemAt: ["$driver", 0] },
                trips: 1,
                lastTripAt: 1,
              },
            },
            {
              $project: {
                driverId: { $toString: "$_id" },
                name: { $ifNull: ["$driver.fullname", "Unknown Rider"] },
                driverType: "$driver.driverType",
                trips: 1,
                lastTripAt: 1,
              },
            },
          ],
        },
      },
    ];

    const [result, payouts, complaintsDoc] = await Promise.all([
      Order.aggregate(pipeline),
      this.computePayoutBreakdown(range),
      SupportTicket.aggregate<{ count: number }>([
        {
          $match: {
            ...buildTicketMatch(range),
            senderType: "rider",
          },
        },
        { $count: "count" },
      ]),
    ]);

    const riderActivity = result?.[0]?.riderActivity?.[0];
    const activeRiders = riderActivity?.activeRiders ?? 0;
    const totalTrips = riderActivity?.totalTrips ?? 0;
    const periodStart = range?.start ?? riderActivity?.firstTripAt;
    const periodEnd = range?.end ?? riderActivity?.lastTripAt ?? new Date();
    const weeksActive = weeksBetween(periodStart, periodEnd);

    const averageTripsPerWeek = Number(
      ((totalTrips || 0) / weeksActive).toFixed(2),
    );
    const averageEarningPerWeek = Number(
      ((payouts.riders || 0) / weeksActive).toFixed(2),
    );

    const topRiders = (result?.[0]?.topRiders ?? []).map((item: any) => ({
      driverId: item.driverId,
      name: item.name,
      driverType: item.driverType,
      trips: item.trips,
      lastTripAt: item.lastTripAt ?? null,
    }));

    const complaints = complaintsDoc?.[0]?.count ?? 0;

    return {
      activeRiders,
      averageTripsPerWeek,
      averageEarningPerWeek,
      complaints,
      topRiders,
    };
  }

  private async buildSupportAndDisputes(
    range?: AnalyticsDateRange,
  ): Promise<SupportAndDisputesOverview> {
    const pipeline: PipelineStage[] = [
      { $match: buildTicketMatch(range) },
      {
        $facet: {
          overview: [
            {
              $group: {
                _id: null,
                total: { $sum: 1 },
                resolved: {
                  $sum: {
                    $cond: [{ $in: ["$status", RESOLVED_STATUSES] }, 1, 0],
                  },
                },
              },
            },
          ],
          breakdown: [
            {
              $addFields: {
                bucket: {
                  $switch: {
                    branches: [
                      {
                        case: {
                          $or: [
                            { $eq: ["$category", "order"] },
                            { $eq: ["$category", "payout"] },
                          ],
                        },
                        then: "refundRequest",
                      },
                      {
                        case: {
                          $or: [
                            { $eq: ["$senderType", "rider"] },
                            { $eq: ["$category", "delivery"] },
                          ],
                        },
                        then: "deliveryHeroComplaints",
                      },
                      {
                        case: {
                          $or: [
                            { $eq: ["$senderType", "outlet"] },
                            { $eq: ["$category", "account"] },
                          ],
                        },
                        then: "vendorDisputes",
                      },
                    ],
                    default: "ticketRaised",
                  },
                },
              },
            },
            {
              $group: {
                _id: "$bucket",
                count: { $sum: 1 },
                resolved: {
                  $sum: {
                    $cond: [{ $in: ["$status", RESOLVED_STATUSES] }, 1, 0],
                  },
                },
              },
            },
          ],
        },
      },
    ];

    const [result] = await SupportTicket.aggregate<{
      overview: Array<{ total?: number; resolved?: number }>;
      breakdown: Array<{ _id: string; count: number; resolved: number }>;
    }>(pipeline);

    const overview = result?.overview?.[0] ?? { total: 0, resolved: 0 };
    const totalTickets = overview.total ?? 0;
    const resolvedTickets = overview.resolved ?? 0;
    const resolvedPercentage = totalTickets
      ? Number(((resolvedTickets / totalTickets) * 100).toFixed(2))
      : 0;

    const breakdownMap = new Map(
      (result?.breakdown ?? []).map((item) => [item._id, item]),
    );

    const categoriesConfig = [
      { key: "ticketRaised", label: "Ticket Raised" },
      { key: "refundRequest", label: "Refund Request" },
      { key: "deliveryHeroComplaints", label: "Delivery Hero Complaints" },
      { key: "vendorDisputes", label: "Vendor Disputes" },
    ];

    const categories = categoriesConfig.map(({ key, label }) => {
      const stats = breakdownMap.get(key) ?? {
        count: key === "ticketRaised" ? totalTickets : 0,
        resolved: key === "ticketRaised" ? resolvedTickets : 0,
      };
      const percentage = stats.count
        ? Number(((stats.resolved / stats.count) * 100).toFixed(2))
        : 0;
      return {
        key,
        label,
        count: stats.count,
        resolved: stats.resolved,
        resolvedPercentage: percentage,
        status: resolveHealthStatus(percentage),
      };
    });

    return {
      totals: {
        total: totalTickets,
        resolved: resolvedTickets,
        resolvedPercentage,
      },
      categories,
    };
  }

  private async aggregateNetRevenue(
    range?: AnalyticsDateRange,
  ): Promise<number> {
    // const [result] = await Order.aggregate<{
    //   total: number;
    // }>([
    //   {
    //     $match: {
    //       ...buildOrderMatch(range),
    //       status: "completed",
    //       "payment.status": "successful",
    //     },
    //   },
    //   { $group: { _id: null, total: { $sum: "$payment.amount" } } },
    // ]);
    // return result?.total ?? 0;

    const [result] = await PlatformTransaction.aggregate<{
      total: number;
    }>([
      {
        $match: {
          // ...buildOrderMatch(range),
          // status: "completed",
          // "payment.status": "successful",
          ...buildTransactionMatch(range),
          transactionType: "credit",
          status: "successful",
        },
      },
      // { $group: { _id: null, total: { $sum: "$payment.amount" } } },
      { $group: { _id: null, total: { $sum: "$netAmount" } } },
    ]);
    return result?.total ?? 0;
  }

  private async aggregateRefunds(range?: AnalyticsDateRange): Promise<number> {
    const [result] = await Transaction.aggregate<{
      total: number;
    }>([
      {
        $match: {
          ...buildTransactionMatch(range),
          userTransactionType: "refund",
          status: "successful",
        },
      },
      { $group: { _id: null, total: { $sum: "$amount" } } },
    ]);
    return result?.total ?? 0;
  }

  private async computePayoutBreakdown(
    range?: AnalyticsDateRange,
  ): Promise<{ vendors: number; riders: number }> {
    // const match: Record<string, unknown> = {
    //   ...buildTransactionMatch(range),
    //   transactionType: "debit",
    //   status: "successful",
    //   $or: [
    //     { userTransactionType: "withdrawal" },
    //     { "meta.payoutType": { $exists: true } },
    //     { description: { $regex: /payout/i } },
    //   ],
    // };

    // const classification = {
    //   $let: {
    //     vars: {
    //       payoutType: { $toLower: { $ifNull: ["$meta.payoutType", ""] } },
    //       role: { $toLower: { $ifNull: ["$meta.role", ""] } },
    //       recipientType: {
    //         $toLower: { $ifNull: ["$meta.recipientType", ""] } },
    //       description: { $toLower: { $ifNull: ["$description", ""] } },
    //     },
    //     in: {
    //       $switch: {
    //         branches: [
    //           {
    //             case: {
    //               $or: [
    //                 { $in: ["$$payoutType", ["vendor", "business", "outlet"]] },
    //                 { $in: ["$$role", ["vendor", "business", "outlet"]] },
    //                 {
    //                   $in: [
    //                     "$$recipientType",
    //                     ["vendor", "business", "outlet"],
    //                   ],
    //                 },
    //                 {
    //                   $regexMatch: {
    //                     input: "$$description",
    //                     regex: /vendor|business|outlet/,
    //                   },
    //                 },
    //               ],
    //             },
    //             then: "vendor",
    //           },
    //           {
    //             case: {
    //               $or: [
    //                 { $in: ["$$payoutType", ["rider", "driver"]] },
    //                 { $in: ["$$role", ["rider", "driver"]] },
    //                 {
    //                   $regexMatch: {
    //                     input: "$$description",
    //                     regex: /rider|driver/,
    //                   },
    //                 },
    //               ],
    //             },
    //             then: "rider",
    //           },
    //         ],
    //         default: "platform",
    //       },
    //     },
    //   },
    // };

    // const results = await Transaction.aggregate<{ _id: string; total: number }>(
    //   [
    //     { $match: match },
    //     { $addFields: { payoutTarget: classification } },
    //     { $group: { _id: "$payoutTarget", total: { $sum: "$amount" } } },
    //   ],
    // );

    // return {
    //   vendors: results.find((item) => item._id === "vendor")?.total ?? 0,
    //   riders: results.find((item) => item._id === "rider")?.total ?? 0,
    // };

    const match = {
      ...buildTransactionMatch(range),
      transactionType: "debit",
      status: "successful",
    };

    const [vendorPayoutAgg, riderPayoutAgg] = await Promise.all([
      VendorTransaction.aggregate<{ total?: number }>([
        {
          $match: {
            ...match,
            userTransactionType: "withdrawal",
          },
        },
        {
          $group: {
            _id: null,
            total: { $sum: { $ifNull: ["$netAmount", "$amount"] } },
          },
        },
      ]),
      DriverTransaction.aggregate<{ total?: number }>([
        {
          $match: {
            ...match,
            driverTransactionType: "withdrawal",
          },
        },
        {
          $group: {
            _id: null,
            total: { $sum: { $ifNull: ["$netAmount", "$amount"] } },
          },
        },
      ]),
    ]);

    return {
      vendors: vendorPayoutAgg?.[0]?.total ?? 0,
      riders: riderPayoutAgg?.[0]?.total ?? 0,
    };
  }

  private async countActiveVendors(
    range?: AnalyticsDateRange,
  ): Promise<number> {
    const orderMatch: Record<string, unknown> = {
      status: "completed",
      "payment.status": "successful",
      isDeleted: { $ne: true },
      ...buildDateMatch(range),
    };

    const pipeline: PipelineStage[] = [
      {
        $lookup: {
          from: ORDER_COLLECTION,
          let: { businessId: "$_id" },
          pipeline: [
            {
              $match: {
                ...orderMatch,
                $expr: { $eq: ["$businessId", "$$businessId"] },
              },
            },
            { $limit: 1 },
          ],
          as: "matchingOrders",
        },
      },
      { $match: { matchingOrders: { $ne: [] } } },
      {
        $lookup: {
          from: VENDOR_COLLECTION,
          localField: "ownerId",
          foreignField: "_id",
          as: "owner",
        },
      },
      { $match: { owner: { $ne: [] } } },
      { $count: "count" },
    ];

    const [doc] = await Business.aggregate<{ count: number }>(pipeline);
    return doc?.count ?? 0;
  }
}

const AdminAnalyticsService = new AdminAnalyticsServiceImpl();
export default AdminAnalyticsService;
