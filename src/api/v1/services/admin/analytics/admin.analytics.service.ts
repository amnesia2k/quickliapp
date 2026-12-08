import Order from "../../../models/Order.model";
import User from "../../../models/User.model";
import Driver from "../../../models/Driver.model";
import Transaction from "../../../models/Transactions.model";
import SupportTicket from "../../../models/SupportTicket.model";
import PlatformTransaction from "../../../models/PlatformTransactions.model";
import VendorTransaction from "../../../models/VendorTransaction.model";
import DriverTransaction from "../../../models/DriverTransaction.model";
import Delivery from "../../../models/Delivery.model";
import CacheManager from "../../cache/cache.manager";
import { AdminServiceImpl } from "../admin.service";
import {
  ANALYTICS_TIMEZONE,
  getDateRange,
} from "../../../utils/analytics/analytics.utils";
import {
  AnalyticsDateRange,
  AnalyticsPeriod,
} from "@/api/v1/types/analytics.type";
import {
  TrendGranularity,
  resolveGranularitySlots,
  buildYearRangeForTimezone,
} from "../finance/finance.metrics.helper";
import { Parser } from "json2csv";
import moment from "moment";
import Business from "@/api/v1/models/Business.model";

export type AdminAnalyticsPeriod = AnalyticsPeriod | "year" | "all";

class AdminAnalyticServiceImpl extends AdminServiceImpl {
  // Helper to resolve range
  private resolveDateRange(
    period?: AdminAnalyticsPeriod,
  ): AnalyticsDateRange | undefined {
    if (!period || period === "all") return undefined;

    if (period === "year") {
      const { range } = buildYearRangeForTimezone();
      const todayRange = getDateRange("today", ANALYTICS_TIMEZONE);
      return { start: range.start, end: todayRange.end };
    }

    if (["today", "week", "month"].includes(period)) {
      return getDateRange(period as AnalyticsPeriod, ANALYTICS_TIMEZONE);
    }

    return undefined;
  }

  private resolveGranularity(period?: AdminAnalyticsPeriod): TrendGranularity {
    switch (period) {
      case "today":
        return "hour";
      case "week":
        return "weekday";
      case "month":
        return "day";
      case "year":
        return "month";
      case "all":
      default:
        return "year";
    }
  }

  private buildDateMatch(range?: AnalyticsDateRange) {
    if (!range) return {};
    return { createdAt: { $gte: range.start, $lte: range.end } };
  }

  /**
   * Helper to build trend data for charts
   */
  private async buildTrend(
    model: any,
    match: any,
    granularity: TrendGranularity,
    range?: AnalyticsDateRange,
  ) {
    const tz = ANALYTICS_TIMEZONE;
    const slots =
      granularity !== "year" ? resolveGranularitySlots(granularity, range) : [];

    const dateGroupKey: Record<TrendGranularity, any> = {
      year: { $year: { date: "$createdAt", timezone: tz } },
      month: { $month: { date: "$createdAt", timezone: tz } },
      day: { $dayOfMonth: { date: "$createdAt", timezone: tz } },
      weekday: { $dayOfWeek: { date: "$createdAt", timezone: tz } },
      hour: { $hour: { date: "$createdAt", timezone: tz } },
    };

    const pipeline: any[] = [
      { $match: match },
      {
        $group: {
          _id: dateGroupKey[granularity],
          count: { $sum: 1 },
        },
      },
    ];

    const results = await model.aggregate(pipeline);

    if (granularity === "year") {
      return results
        .map((r: any) => ({ label: String(r._id), amount: r.count }))
        .sort((a: any, b: any) => a.label.localeCompare(b.label));
    }

    // Filter slots up to current time if range covers today
    let filteredSlots = slots;
    const now = moment().utcOffset(1);
    const isCurrentPeriod = range
      ? now.isBetween(range.start, range.end)
      : false;

    if (isCurrentPeriod) {
      if (granularity === "hour") {
        const currentHour = now.hour();
        filteredSlots = slots.filter((s) => s.index <= currentHour);
      } else if (granularity === "day") {
        const currentDay = now.date();
        filteredSlots = slots.filter((s) => s.index <= currentDay);
      } else if (granularity === "weekday") {
        // Mongo $dayOfWeek: 1=Sun, 2=Mon... 7=Sat
        // Our weekday slots are [2, 3, 4, 5, 6, 7, 1]
        const currentDayOfWeek = now.day() + 1; // moment.day() is 0-6 (Sun-Sat)
        const order = [2, 3, 4, 5, 6, 7, 1];
        const currentIndexInOrder = order.indexOf(currentDayOfWeek);
        filteredSlots = slots.filter(
          (s) => order.indexOf(s.index) <= currentIndexInOrder,
        );
      }
    }

    return filteredSlots.map((slot) => {
      const found = results.find((r: any) => r._id === slot.index);
      return {
        label: slot.label,
        amount: found ? found.count : 0,
      };
    });
  }

  // 1. /metrics?period
  async getMetrics(period?: AdminAnalyticsPeriod) {
    const range = this.resolveDateRange(period);
    const cacheKey = `admin_analytics_metrics_${period ?? "all"}`;

    return CacheManager.wrap(cacheKey, async () => {
      const dateMatch = this.buildDateMatch(range);

      const [
        totalOrders,
        activeCustomers,
        activeRiders,
        activeVendors,
        revenueAgg,
      ] = await Promise.all([
        Order.countDocuments({ ...dateMatch, isDeleted: { $ne: true } }),
        User.countDocuments({
          role: "customer",
          phoneVerified: true,
          emailVerified: true,
        }),
        Driver.countDocuments({ isFullyVerified: true }),
        Business.countDocuments({ "verification.isFullyVerified": true }),
        PlatformTransaction.aggregate([
          {
            $match: {
              ...dateMatch,
              transactionType: "credit",
              status: "successful",
            },
          },
          { $group: { _id: null, total: { $sum: "$netAmount" } } },
        ]),
      ]);

      return {
        totalOrders,
        activeCustomers,
        activeRiders,
        activeVendors,
        revenue: revenueAgg[0]?.total ?? 0,
      };
    });
  }

  // 2. /performance?period
  async getPerformance(period?: AdminAnalyticsPeriod) {
    const range = this.resolveDateRange(period);
    const granularity = this.resolveGranularity(period);
    const cacheKey = `admin_analytics_performance_${period ?? "all"}`;

    return CacheManager.wrap(cacheKey, async () => {
      const dateMatch = this.buildDateMatch(range);

      const [summaryAgg, chartData] = await Promise.all([
        Order.aggregate([
          { $match: { ...dateMatch, isDeleted: { $ne: true } } },
          {
            $group: {
              _id: null,
              total: { $sum: 1 },
              completed: {
                $sum: { $cond: [{ $eq: ["$status", "completed"] }, 1, 0] },
              },
              failed: {
                $sum: {
                  $cond: [{ $in: ["$status", ["canceled", "rejected"]] }, 1, 0],
                },
              },
              durations: {
                $push: {
                  $let: {
                    vars: {
                      pickup: {
                        $arrayElemAt: [
                          {
                            $filter: {
                              input: "$timeline",
                              as: "t",
                              cond: {
                                $eq: ["$$t.status", "rider:picked-up-order"],
                              },
                            },
                          },
                          0,
                        ],
                      },
                      completed: {
                        $arrayElemAt: [
                          {
                            $filter: {
                              input: "$timeline",
                              as: "t",
                              cond: { $eq: ["$$t.status", "completed"] },
                            },
                          },
                          0,
                        ],
                      },
                    },
                    in: {
                      $cond: [
                        { $and: ["$$pickup", "$$completed"] },
                        {
                          $subtract: [
                            "$$completed.timestamp",
                            "$$pickup.timestamp",
                          ],
                        },
                        null,
                      ],
                    },
                  },
                },
              },
            },
          },
          {
            $project: {
              total: 1,
              completed: 1,
              failed: 1,
              avgDeliveryTime: { $avg: "$durations" },
            },
          },
        ]),
        this.buildTrend(
          Order,
          { ...dateMatch, isDeleted: { $ne: true }, status: "completed" },
          granularity,
          range,
        ),
      ]);

      const summary = summaryAgg[0] || {
        total: 0,
        completed: 0,
        failed: 0,
        avgDeliveryTime: 0,
      };
      const successRate = summary.total
        ? (summary.completed / summary.total) * 100
        : 0;

      return {
        successRate: Number(successRate.toFixed(2)),
        avgDeliveryTime: Math.round((summary.avgDeliveryTime ?? 0) / 60000),
        failedDeliveries: summary.failed,
        chartData,
      };
    });
  }

  // 3. /revenue?period
  async getRevenue(period?: AdminAnalyticsPeriod) {
    const range = this.resolveDateRange(period);
    const cacheKey = `admin_analytics_revenue_${period ?? "all"}`;

    return CacheManager.wrap(cacheKey, async () => {
      const dateMatch = this.buildDateMatch(range);

      const [netRevenueAgg, refundsAgg, vendorPayoutAgg, driverPayoutAgg] =
        await Promise.all([
          PlatformTransaction.aggregate([
            {
              $match: {
                ...dateMatch,
                transactionType: "credit",
                status: "successful",
              },
            },
            { $group: { _id: null, total: { $sum: "$netAmount" } } },
          ]),
          Transaction.aggregate([
            {
              $match: {
                ...dateMatch,
                userTransactionType: "refund",
                status: "successful",
              },
            },
            { $group: { _id: null, total: { $sum: "$amount" } } },
          ]),
          VendorTransaction.aggregate([
            {
              $match: {
                ...dateMatch,
                transactionType: "debit",
                userTransactionType: "withdrawal",
                status: "successful",
              },
            },
            { $group: { _id: null, total: { $sum: "$amount" } } },
          ]),
          DriverTransaction.aggregate([
            {
              $match: {
                ...dateMatch,
                transactionType: "debit",
                driverTransactionType: "withdrawal",
                status: "successful",
              },
            },
            { $group: { _id: null, total: { $sum: "$amount" } } },
          ]),
        ]);

      const netRevenue = netRevenueAgg[0]?.total ?? 0;
      const refunds = refundsAgg[0]?.total ?? 0;
      const vendorPayouts = vendorPayoutAgg[0]?.total ?? 0;
      const driverPayouts = driverPayoutAgg[0]?.total ?? 0;

      const totalDist = netRevenue + vendorPayouts + driverPayouts;
      const resolvePct = (val: number) =>
        totalDist ? Number(((val / totalDist) * 100).toFixed(0)) : 0;

      return {
        netRevenue,
        refunds,
        payoutsToVendors: vendorPayouts,
        payoutsToRiders: driverPayouts,
        distribution: [
          { label: "Platform Commission", value: resolvePct(netRevenue) },
          { label: "Delivery Hero Share", value: resolvePct(driverPayouts) },
          { label: "Vendors' Share", value: resolvePct(vendorPayouts) },
        ],
      };
    });
  }

  // 4. /customer-insight?period
  async getCustomerInsight(period?: AdminAnalyticsPeriod) {
    const range = this.resolveDateRange(period);
    const cacheKey = `admin_analytics_customer_insight_${period ?? "all"}`;

    return CacheManager.wrap(cacheKey, async () => {
      const dateMatch = this.buildDateMatch(range);

      const [
        newSignups,
        returningUsersAgg,
        avgSpendAgg,
        refundRequests,
        topLocations,
      ] = await Promise.all([
        User.countDocuments({ ...dateMatch, role: "customer" }),
        Order.aggregate([
          {
            $match: {
              ...dateMatch,
              status: "completed",
              userId: { $ne: null },
            },
          },
          { $group: { _id: "$userId", count: { $sum: 1 } } },
          { $match: { count: { $gt: 1 } } },
          { $count: "count" },
        ]),
        Order.aggregate([
          {
            $match: {
              ...dateMatch,
              status: "completed",
              userId: { $ne: null },
            },
          },
          { $group: { _id: null, avg: { $avg: "$payment.amount" } } },
        ]),
        Transaction.countDocuments({
          ...dateMatch,
          userTransactionType: "refund",
        }),
        Order.aggregate([
          { $match: { ...dateMatch, status: "completed" } },
          { $group: { _id: "$dropoff.city", count: { $sum: 1 } } },
          { $sort: { count: -1 } },
          { $limit: 5 },
        ]),
      ]);

      const returningUsersCount = returningUsersAgg[0]?.count ?? 0;
      const totalUsersWithOrders = await Order.distinct("userId", {
        ...dateMatch,
        status: "completed",
        userId: { $ne: null },
      }).then((u) => u.length);
      const returningPct = totalUsersWithOrders
        ? (returningUsersCount / totalUsersWithOrders) * 100
        : 0;

      const totalLocCount = topLocations.reduce((a, b) => a + b.count, 0);

      return {
        newSignups,
        returningUsers: Math.round(returningPct),
        avgSpendPerUser: Math.round(avgSpendAgg[0]?.avg ?? 0),
        refundRequests,
        topCustomerLocations: topLocations.map((l) => ({
          location: l._id || "Other",
          percentage: totalLocCount
            ? Math.round((l.count / totalLocCount) * 100)
            : 0,
        })),
      };
    });
  }

  // 5. /delivery-performance?period
  async getDeliveryPerformance(period?: AdminAnalyticsPeriod) {
    const range = this.resolveDateRange(period);
    const cacheKey = `admin_analytics_delivery_performance_${period ?? "all"}`;

    return CacheManager.wrap(cacheKey, async () => {
      const dateMatch = this.buildDateMatch(range);

      const [activeHeroesAgg, tripsAgg, earningAgg, complaints, topHeroes] =
        await Promise.all([
          Driver.aggregate([
            { $match: { isFullyVerified: true } },
            { $group: { _id: "$driverType", count: { $sum: 1 } } },
          ]),
          Delivery.aggregate([
            {
              $match: {
                ...dateMatch,
                completed: true,
                driverId: { $ne: null },
              },
            },
            { $group: { _id: "$driverId", count: { $sum: 1 } } },
            { $group: { _id: null, avg: { $avg: "$count" } } },
          ]),
          DriverTransaction.aggregate([
            {
              $match: {
                ...dateMatch,
                driverTransactionType: "delivery_payment",
                status: "successful",
              },
            },
            { $group: { _id: "$driverId", total: { $sum: "$amount" } } },
            { $group: { _id: null, avg: { $avg: "$total" } } },
          ]),
          SupportTicket.countDocuments({ ...dateMatch, senderType: "rider" }),
          Delivery.aggregate([
            {
              $match: {
                ...dateMatch,
                completed: true,
                driverId: { $ne: null },
              },
            },
            { $group: { _id: "$driverId", count: { $sum: 1 } } },
            { $sort: { count: -1 } },
            { $limit: 3 },
            {
              $lookup: {
                from: "drivers",
                localField: "_id",
                foreignField: "_id",
                as: "driver",
              },
            },
            {
              $project: {
                name: { $arrayElemAt: ["$driver.fullname", 0] },
                deliveries: "$count",
              },
            },
          ]),
        ]);

      const riders = activeHeroesAgg.find((h) => h._id === "rider")?.count ?? 0;
      const walkers =
        activeHeroesAgg.find((h) => h._id === "walker")?.count ?? 0;

      return {
        activeDeliveryHero: riders + walkers,
        activeBreakdown: { riders, walkers },
        avgTripsPerDeliveryHero: Math.round(tripsAgg[0]?.avg ?? 0),
        avgEarningPerWeek: Math.round(earningAgg[0]?.avg ?? 0),
        complaints,
        topDeliveryHeroes: topHeroes,
      };
    });
  }

  // 6. /export?period
  async exportAnalytics(period?: AdminAnalyticsPeriod) {
    const [metrics, performance, revenue, insight, delivery] =
      await Promise.all([
        this.getMetrics(period),
        this.getPerformance(period),
        this.getRevenue(period),
        this.getCustomerInsight(period),
        this.getDeliveryPerformance(period),
      ]);

    const data = [
      { Metric: "Total Orders", Value: metrics.totalOrders },
      { Metric: "Active Customers", Value: metrics.activeCustomers },
      { Metric: "Active Riders", Value: metrics.activeRiders },
      { Metric: "Active Vendors", Value: metrics.activeVendors },
      { Metric: "Revenue", Value: metrics.revenue },
      { Metric: "Success Rate (%)", Value: performance.successRate },
      {
        Metric: "Avg Delivery Time (mins)",
        Value: performance.avgDeliveryTime,
      },
      { Metric: "Failed Deliveries", Value: performance.failedDeliveries },
      { Metric: "Net Revenue", Value: revenue.netRevenue },
      { Metric: "Refunds", Value: revenue.refunds },
      { Metric: "Payouts to Vendors", Value: revenue.payoutsToVendors },
      { Metric: "Payouts to Riders", Value: revenue.payoutsToRiders },
      { Metric: "New Signups", Value: insight.newSignups },
      { Metric: "Returning Users (%)", Value: insight.returningUsers },
      { Metric: "Avg Spend/User", Value: insight.avgSpendPerUser },
      { Metric: "Refund Requests", Value: insight.refundRequests },
      { Metric: "Complaints", Value: delivery.complaints },
    ];

    const parser = new Parser();
    const csv = parser.parse(data);

    return {
      csv,
      filename: `admin_analytics_${period ?? "all"}_${moment().format("YYYYMMDD_HHmmss")}.csv`,
    };
  }
}

const AdminAnalyticService = new AdminAnalyticServiceImpl();
export default AdminAnalyticService;
