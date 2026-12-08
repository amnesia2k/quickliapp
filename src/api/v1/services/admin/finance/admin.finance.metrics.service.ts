import User from "@/api/v1/models/User.model";
import Driver from "@/api/v1/models/Driver.model";
import Outlet from "@/api/v1/models/Outlet.model";
import Business from "@/api/v1/models/Business.model";
import Transaction from "@/api/v1/models/Transactions.model";
import DriverTransaction from "@/api/v1/models/DriverTransaction.model";
import VendorTransaction from "@/api/v1/models/VendorTransaction.model";
import {
  AnalyticsDateRange,
  AnalyticsPeriod,
} from "@/api/v1/types/analytics.type";
import {
  ANALYTICS_TIMEZONE,
  getDateRange,
} from "@/api/v1/utils/analytics/analytics.utils";
import { AdminServiceImpl } from "../admin.service";
import { buildDateMatch } from "../analytics/analytics.helper";
import {
  TrendGranularity,
  buildSettlementBucketProjection,
  buildTrendSubPipeline,
  buildYearRangeForTimezone,
  buildZeroTrend,
  resolveGranularitySlots,
} from "./finance.metrics.helper";

type TrendPoint = { label: string; amount: number };

interface FinanceSummary {
  totalWalletBalance: number;
  allPendingPayouts: number;
  settledThisWeek: number;
  activeRefundRequests: number;
}

interface PayoutVolumeTrend {
  deliveryHero: TrendPoint[];
  businesses: TrendPoint[];
  refund: TrendPoint[];
}

interface SettlementTimeline {
  completed: number;
  pending: number;
  failed: number;
}

export type AdminFinancePeriod = AnalyticsPeriod | "year" | "all";

export interface FinanceMetricsResponse {
  summary: FinanceSummary;
  payoutVolumeTrend: PayoutVolumeTrend;
  settlementTimeline: SettlementTimeline;
}

/* ------------------------------------------------------------------ */
/*  Facet result shapes                                               */
/* ------------------------------------------------------------------ */

interface SumResult {
  total: number;
}
interface TrendResult {
  trend: TrendPoint[];
}
interface BucketResult {
  _id: string;
  count: number;
}

interface VendorDriverFacetOutput {
  pendingPayouts: SumResult[];
  settled: SumResult[];
  trend: TrendResult[];
  settlementBuckets: BucketResult[];
}

interface TransactionFacetOutput {
  activeRefunds: { count: number }[];
  refundTrend: TrendResult[];
}

/* ------------------------------------------------------------------ */
/*  Service                                                           */
/* ------------------------------------------------------------------ */

class AdminFinanceMetricsServiceImpl extends AdminServiceImpl {
  async getFinanceMetrics(opts?: {
    period?: AdminFinancePeriod;
  }): Promise<FinanceMetricsResponse> {
    const period = opts?.period;
    const range = this.resolveDateRange(period);
    const granularity = this.resolveGranularity(period);

    // ---- 7 queries in parallel (down from 14) ----
    const [
      userBal,
      driverBal,
      outletBal,
      businessBal,
      vendorFacet,
      driverFacet,
      txFacet,
    ] = await Promise.all([
      this.aggregateWalletBalance(User),
      this.aggregateWalletBalance(Driver),
      this.aggregateWalletBalance(Outlet),
      this.aggregateWalletBalance(Business),
      this.runVendorFacet(range, granularity),
      this.runDriverFacet(range, granularity),
      this.runTransactionFacet(range, granularity),
    ]);

    // ---- Extract summary ----
    const summary: FinanceSummary = {
      totalWalletBalance: userBal + driverBal + outletBal + businessBal,
      allPendingPayouts:
        (vendorFacet.pendingPayouts[0]?.total ?? 0) +
        (driverFacet.pendingPayouts[0]?.total ?? 0),
      settledThisWeek:
        (vendorFacet.settled[0]?.total ?? 0) +
        (driverFacet.settled[0]?.total ?? 0),
      activeRefundRequests: txFacet.activeRefunds[0]?.count ?? 0,
    };

    // ---- Extract trend ----
    const emptyTrend = buildZeroTrend(granularity, range);
    const payoutVolumeTrend: PayoutVolumeTrend = {
      deliveryHero: driverFacet.trend[0]?.trend ?? emptyTrend,
      businesses: vendorFacet.trend[0]?.trend ?? emptyTrend,
      refund: txFacet.refundTrend[0]?.trend ?? emptyTrend,
    };

    // ---- Extract settlement timeline ----
    const allBuckets = [
      ...vendorFacet.settlementBuckets,
      ...driverFacet.settlementBuckets,
    ];
    const settlementTimeline = allBuckets.reduce(
      (acc, item) => {
        if (item._id === "completed") acc.completed += item.count ?? 0;
        else if (item._id === "failed") acc.failed += item.count ?? 0;
        else acc.pending += item.count ?? 0;
        return acc;
      },
      { completed: 0, pending: 0, failed: 0 } as SettlementTimeline,
    );

    return { summary, payoutVolumeTrend, settlementTimeline };
  }

  /* ---------------------------------------------------------------- */
  /*  Period helpers                                                   */
  /* ---------------------------------------------------------------- */

  private resolveDateRange(
    period?: AdminFinancePeriod,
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

  private resolveGranularity(period?: AdminFinancePeriod): TrendGranularity {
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

  /* ---------------------------------------------------------------- */
  /*  Wallet balance (simple $group — fast)                           */
  /* ---------------------------------------------------------------- */

  private async aggregateWalletBalance(
    model: typeof User | typeof Driver | typeof Outlet | typeof Business,
    balanceField = "$wallet.balance",
  ): Promise<number> {
    const [doc] = await model.aggregate<{ total: number }>([
      {
        $group: {
          _id: null,
          total: { $sum: { $ifNull: [balanceField, 0] } },
        },
      },
    ]);
    return doc?.total ?? 0;
  }

  /* ---------------------------------------------------------------- */
  /*  VendorTransaction — 1 query, 4 facets                          */
  /* ---------------------------------------------------------------- */

  private async runVendorFacet(
    range: AnalyticsDateRange | undefined,
    granularity: TrendGranularity,
  ): Promise<VendorDriverFacetOutput> {
    const trendSub = buildTrendSubPipeline({
      granularity,
      slots:
        granularity !== "year"
          ? resolveGranularitySlots(granularity, range)
          : undefined,
      statusMatch: { status: "successful" },
    });

    const [result] = await VendorTransaction.aggregate<VendorDriverFacetOutput>(
      [
        {
          $match: {
            transactionType: "debit",
            userTransactionType: "withdrawal",
            ...buildDateMatch(range),
          },
        },
        {
          $facet: {
            pendingPayouts: [
              { $match: { status: "pending" } },
              {
                $group: {
                  _id: null,
                  total: { $sum: { $ifNull: ["$amount", 0] } },
                },
              },
            ],
            settled: [
              { $match: { status: "successful" } },
              {
                $group: {
                  _id: null,
                  total: { $sum: { $ifNull: ["$amount", 0] } },
                },
              },
            ],
            trend: trendSub,
            settlementBuckets: [
              {
                $addFields: {
                  settlementStatus: buildSettlementBucketProjection("$status"),
                },
              },
              { $group: { _id: "$settlementStatus", count: { $sum: 1 } } },
            ],
          },
        },
      ],
    );

    return (
      result ?? {
        pendingPayouts: [],
        settled: [],
        trend: [],
        settlementBuckets: [],
      }
    );
  }

  /* ---------------------------------------------------------------- */
  /*  DriverTransaction — 1 query, 4 facets                          */
  /* ---------------------------------------------------------------- */

  private async runDriverFacet(
    range: AnalyticsDateRange | undefined,
    granularity: TrendGranularity,
  ): Promise<VendorDriverFacetOutput> {
    const trendSub = buildTrendSubPipeline({
      granularity,
      slots:
        granularity !== "year"
          ? resolveGranularitySlots(granularity, range)
          : undefined,
      statusMatch: { status: "successful" },
    });

    const [result] = await DriverTransaction.aggregate<VendorDriverFacetOutput>(
      [
        {
          $match: {
            transactionType: "debit",
            driverTransactionType: "withdrawal",
            ...buildDateMatch(range),
          },
        },
        {
          $facet: {
            pendingPayouts: [
              { $match: { status: "pending" } },
              {
                $group: {
                  _id: null,
                  total: { $sum: { $ifNull: ["$amount", 0] } },
                },
              },
            ],
            settled: [
              { $match: { status: "successful" } },
              {
                $group: {
                  _id: null,
                  total: { $sum: { $ifNull: ["$amount", 0] } },
                },
              },
            ],
            trend: trendSub,
            settlementBuckets: [
              {
                $addFields: {
                  settlementStatus: buildSettlementBucketProjection("$status"),
                },
              },
              { $group: { _id: "$settlementStatus", count: { $sum: 1 } } },
            ],
          },
        },
      ],
    );

    return (
      result ?? {
        pendingPayouts: [],
        settled: [],
        trend: [],
        settlementBuckets: [],
      }
    );
  }

  /* ---------------------------------------------------------------- */
  /*  Transaction — 1 query, 2 facets                                */
  /* ---------------------------------------------------------------- */

  private async runTransactionFacet(
    range: AnalyticsDateRange | undefined,
    granularity: TrendGranularity,
  ): Promise<TransactionFacetOutput> {
    const trendSub = buildTrendSubPipeline({
      granularity,
      slots:
        granularity !== "year"
          ? resolveGranularitySlots(granularity, range)
          : undefined,
      statusMatch: { status: "successful" },
    });

    const [result] = await Transaction.aggregate<TransactionFacetOutput>([
      {
        $match: {
          userTransactionType: "refund",
          ...buildDateMatch(range),
        },
      },
      {
        $facet: {
          activeRefunds: [
            { $match: { status: { $in: ["pending", "processing"] } } },
            { $count: "count" },
          ],
          refundTrend: trendSub,
        },
      },
    ]);

    return result ?? { activeRefunds: [], refundTrend: [] };
  }
}

const AdminFinanceMetricsService = new AdminFinanceMetricsServiceImpl();
export default AdminFinanceMetricsService;
