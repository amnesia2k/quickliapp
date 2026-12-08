import { Types, ObjectId, PipelineStage } from "mongoose";
import Order from "../../models/Order.model";
import Outlet from "../../models/Outlet.model";
import { BusinessService } from "./business.service";
import { CustomError } from "../../utils";
import {
  AnalyticsPeriod,
  AnalyticsResponse,
  AnalyticsDateRange,
  OrderSummarySeries,
  TopDeliveryLocation,
  SalesBreakdownSeries,
  CustomerInsights,
  AnalyticsMetrics,
  ProductPerformance,
} from "@/api/v1/types/analytics.type";
import {
  ANALYTICS_TIMEZONE,
  buildHourlySeries,
  getDateRange,
  resolveDailyComparisonDates,
  sortSeriesChronologically,
} from "../../utils/analytics/analytics.utils";

type CoreMetrics = Pick<
  AnalyticsMetrics,
  "totalOrders" | "totalSales" | "canceledOrders"
>;

type ScopeMatch = Record<string, unknown>;

class BusinessAnalyticsService extends BusinessService {
  async getBusinessAnalytics(
    businessId: ObjectId | string,
    opts?: { period?: unknown; tDate?: string; yDate?: string },
  ): Promise<AnalyticsResponse> {
    const normalizedBusinessId = this.normalizeObjectId(businessId, "Business");
    const business = await this.getBusinessById(
      normalizedBusinessId.toString(),
    );
    if (!business) {
      throw new CustomError("Business not found", 404);
    }

    const period = this.resolvePeriod(opts?.period);
    const periodRange = getDateRange(period, ANALYTICS_TIMEZONE);

    const scopeMatch: ScopeMatch = {
      businessId: normalizedBusinessId,
      isDeleted: { $ne: true },
    };

    const [
      coreMetrics,
      orderSummary,
      topDeliveryLocations,
      salesBreakdown,
      customerInsights,
      productPerformance,
    ] = await Promise.all([
      this.buildMetrics(scopeMatch),
      this.buildOrderSummary(scopeMatch, normalizedBusinessId, {
        tDate: opts?.tDate,
        yDate: opts?.yDate,
      }),
      this.buildTopDeliveryLocations(scopeMatch),
      this.buildSalesBreakdown(scopeMatch, period, periodRange),
      this.buildCustomerInsights(scopeMatch),
      this.buildProductPerformance(scopeMatch, period, periodRange),
    ]);

    const metrics: AnalyticsMetrics = {
      ...coreMetrics,
      newCustomers: customerInsights.new,
    };

    return {
      metrics,
      orderSummary,
      topDeliveryLocations,
      salesBreakdown,
      customerInsights,
      productPerformance,
    };
  }

  private resolvePeriod(rawPeriod: unknown): AnalyticsPeriod {
    if (
      typeof rawPeriod === "string" &&
      ["today", "week", "month"].includes(rawPeriod)
    ) {
      return rawPeriod as AnalyticsPeriod;
    }

    if (Array.isArray(rawPeriod)) {
      const match = rawPeriod.find(
        (value): value is AnalyticsPeriod =>
          typeof value === "string" &&
          ["today", "week", "month"].includes(value),
      );
      if (match) return match;
    }

    return "today";
  }

  private normalizeObjectId(
    id: ObjectId | string,
    label: string,
  ): Types.ObjectId {
    if (id instanceof Types.ObjectId) {
      return id;
    }

    if (typeof id === "string" && Types.ObjectId.isValid(id)) {
      return new Types.ObjectId(id);
    }

    throw new CustomError(`${label} not found`, 404);
  }

  private buildMatch(
    scope: ScopeMatch,
    range?: AnalyticsDateRange,
  ): ScopeMatch {
    if (!range) return { ...scope };
    return {
      ...scope,
      createdAt: {
        $gte: range.start,
        $lte: range.end,
      },
    };
  }

  private async buildMetrics(scope: ScopeMatch): Promise<CoreMetrics> {
    const pipeline: PipelineStage[] = [
      { $match: this.buildMatch(scope) },
      {
        $group: {
          _id: null,
          totalOrders: { $sum: 1 },
          totalSales: {
            $sum: {
              $cond: [
                {
                  $and: [
                    { $eq: ["$status", "completed"] },
                    { $eq: ["$payment.status", "successful"] },
                  ],
                },
                "$payment.amount",
                0,
              ],
            },
          },
          canceledOrders: {
            $sum: {
              $cond: [{ $eq: ["$status", "canceled"] }, 1, 0],
            },
          },
        },
      },
      {
        $project: {
          _id: 0,
          totalOrders: 1,
          totalSales: 1,
          canceledOrders: 1,
        },
      },
    ];

    const [result] = await Order.aggregate<CoreMetrics>(pipeline);
    return {
      totalOrders: result?.totalOrders ?? 0,
      totalSales: result?.totalSales ?? 0,
      canceledOrders: result?.canceledOrders ?? 0,
    };
  }

  private async buildOrderSummary(
    scope: ScopeMatch,
    businessId: Types.ObjectId,
    dates?: { tDate?: string; yDate?: string },
  ): Promise<OrderSummarySeries> {
    const { openTime, closeTime } =
      await this.getBusinessOperatingHours(businessId);
    const { target, comparison } = resolveDailyComparisonDates(
      dates?.tDate,
      dates?.yDate,
      ANALYTICS_TIMEZONE,
    );

    const [targetSeries, comparisonSeries] = await Promise.all([
      this.aggregateHourly(scope, target.range, openTime, closeTime),
      this.aggregateHourly(scope, comparison.range, openTime, closeTime),
    ]);

    return {
      tDate: targetSeries,
      yDate: comparisonSeries,
    };
  }

  private async aggregateHourly(
    scope: ScopeMatch,
    range: AnalyticsDateRange,
    openTime: string,
    closeTime: string,
  ) {
    const pipeline: PipelineStage[] = [
      { $match: this.buildMatch(scope, range) },
      {
        $group: {
          _id: {
            $hour: {
              date: "$createdAt",
              timezone: ANALYTICS_TIMEZONE,
            },
          },
          count: { $sum: 1 },
        },
      },
      {
        $project: {
          _id: 0,
          hour: "$_id",
          count: 1,
        },
      },
      { $sort: { hour: 1 } },
    ];

    const hourlyData = await Order.aggregate<{ hour: number; count: number }>(
      pipeline,
    );
    const openHour = parseInt(openTime.split(":")[0] ?? "0", 10);
    const closeHour = parseInt(closeTime.split(":")[0] ?? "23", 10);
    const normalizedOpenHour = Number.isNaN(openHour)
      ? 0
      : Math.min(Math.max(openHour, 0), 23);
    const normalizedCloseHour = Number.isNaN(closeHour)
      ? 23
      : Math.min(Math.max(closeHour, 0), 23);
    const effectiveCloseHour = Math.max(
      normalizedOpenHour,
      normalizedCloseHour,
    );

    return buildHourlySeries(hourlyData).filter((item) => {
      const hour = parseInt(item.time.split(":")[0] ?? "0", 10);
      if (Number.isNaN(hour)) return false;
      return hour >= normalizedOpenHour && hour <= effectiveCloseHour;
    });
  }

  private async getBusinessOperatingHours(
    businessId: Types.ObjectId,
  ): Promise<{ openTime: string; closeTime: string }> {
    const outlets = await Outlet.find(
      { businessId, isDeleted: { $ne: true } },
      "openingHours",
    ).lean();

    const allHours = outlets.flatMap((outlet) => outlet.openingHours ?? []);
    const openHours = allHours
      .map((h) => parseInt(h.open?.split(":")[0] ?? "", 10))
      .filter((hour) => !Number.isNaN(hour));
    const closeHours = allHours
      .map((h) => parseInt(h.close?.split(":")[0] ?? "", 10))
      .filter((hour) => !Number.isNaN(hour));

    const openHour = openHours.length ? Math.min(...openHours) : 0;
    const closeHour = closeHours.length ? Math.max(...closeHours) : 23;
    const normalizedOpenHour = Math.min(Math.max(openHour, 0), 23);
    const normalizedCloseHour = Math.max(
      Math.min(Math.max(closeHour, 0), 23),
      normalizedOpenHour,
    );

    const formatHour = (hour: number) =>
      `${hour.toString().padStart(2, "0")}:00`;

    return {
      openTime: formatHour(normalizedOpenHour),
      closeTime: formatHour(normalizedCloseHour),
    };
  }

  private async buildTopDeliveryLocations(
    scope: ScopeMatch,
  ): Promise<TopDeliveryLocation[]> {
    const pipeline: PipelineStage[] = [
      { $match: this.buildMatch(scope) },
      {
        $project: {
          city: {
            $ifNull: [
              "$deliveryAddress.city",
              { $ifNull: ["$dropoff.city", "$pickup.city"] },
            ],
          },
          state: {
            $ifNull: [
              "$deliveryAddress.state",
              { $ifNull: ["$dropoff.state", "$pickup.state"] },
            ],
          },
        },
      },
      {
        $project: {
          location: {
            $cond: [
              {
                $and: [{ $ne: ["$city", null] }, { $ne: ["$city", ""] }],
              },
              "$city",
              {
                $cond: [
                  {
                    $and: [{ $ne: ["$state", null] }, { $ne: ["$state", ""] }],
                  },
                  "$state",
                  "Unknown",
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
      { $sort: { orderCount: -1 } },
      { $limit: 5 },
      {
        $project: {
          _id: 0,
          location: "$_id",
          orderCount: 1,
        },
      },
    ];

    return Order.aggregate<TopDeliveryLocation>(pipeline);
  }

  private async buildSalesBreakdown(
    scope: ScopeMatch,
    period: AnalyticsPeriod,
    range: AnalyticsDateRange,
  ): Promise<SalesBreakdownSeries> {
    const isToday = period === "today";
    const isWeek = period === "week";
    const isMonth = period === "month";

    // Group successful orders by the requested granularity so the chart stays accurate.
    const pipeline: PipelineStage[] = [
      {
        $match: {
          ...scope,
          status: "completed",
          "payment.status": "successful",
          createdAt: { $gte: range.start, $lte: range.end },
        },
      },
      {
        $group: {
          _id: isToday
            ? {
                $hour: {
                  date: "$createdAt",
                  timezone: ANALYTICS_TIMEZONE,
                },
              }
            : isWeek
              ? {
                  $dayOfWeek: {
                    date: "$createdAt",
                    timezone: ANALYTICS_TIMEZONE,
                  },
                }
              : {
                  $dateToString: {
                    format: "%Y-%m-%d",
                    date: "$createdAt",
                    timezone: ANALYTICS_TIMEZONE,
                  },
                },
          amount: { $sum: "$payment.amount" },
        },
      },
      { $sort: { _id: 1 } },
      {
        $project: {
          _id: 0,
          time: "$_id",
          amount: 1,
        },
      },
    ];

    const results = await Order.aggregate<{ time: any; amount: number }>(
      pipeline,
    );

    let data: { time: string; amount: number }[];

    if (isToday) {
      data = results.map((r) => ({
        time: `${r.time.toString().padStart(2, "0")}:00`,
        amount: r.amount,
      }));
    } else if (isWeek) {
      const days = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
      data = results.map((r) => ({
        time: days[(r.time - 1) % 7],
        amount: r.amount,
      }));
    } else if (isMonth) {
      data = results.map((r) => ({
        time: r.time,
        amount: r.amount,
      }));
    } else {
      data = [];
    }

    return {
      period,
      data: sortSeriesChronologically(data ?? []),
    };
  }

  private async buildProductPerformance(
    scope: ScopeMatch,
    period: AnalyticsPeriod,
    range: AnalyticsDateRange,
  ): Promise<ProductPerformance> {
    const matchStage: PipelineStage.Match = {
      $match: {
        ...this.buildMatch(scope, range),
        status: "completed",
        "payment.status": "successful",
      },
    };

    const timeGrouping =
      period === "today"
        ? {
            $hour: {
              date: "$createdAt",
              timezone: ANALYTICS_TIMEZONE,
            },
          }
        : period === "week"
          ? {
              $dayOfWeek: {
                date: "$createdAt",
                timezone: ANALYTICS_TIMEZONE,
              },
            }
          : {
              $dateToString: {
                format: "%Y-%m-%d",
                date: "$createdAt",
                timezone: ANALYTICS_TIMEZONE,
              },
            };

    const pipeline: PipelineStage[] = [
      matchStage,
      { $unwind: "$items" },
      {
        $group: {
          _id: {
            productId: "$items.productId",
            productName: "$items.name",
            time: timeGrouping,
          },
          sales: { $sum: "$items.subtotal" },
        },
      },
      {
        $group: {
          _id: {
            productId: "$_id.productId",
            productName: "$_id.productName",
          },
          totalSales: { $sum: "$sales" },
          breakdown: {
            $push: {
              time: "$_id.time",
              sales: "$sales",
            },
          },
        },
      },
      {
        $project: {
          _id: 0,
          productId: "$_id.productId",
          name: "$_id.productName",
          totalSales: 1,
          breakdown: 1,
        },
      },
      { $sort: { totalSales: -1 } },
    ];

    type AggregatedProduct = {
      productId?: Types.ObjectId | string;
      name: string;
      totalSales: number;
      breakdown: { time: number | string; sales: number }[];
    };

    const aggregatedResults =
      await Order.aggregate<AggregatedProduct>(pipeline);

    if (!aggregatedResults.length) {
      return {
        period,
        chart: [],
        topSellingProducts: [],
        leastPerformingProduct: null,
      };
    }

    type NormalizedProduct = {
      id: string;
      name: string;
      totalSales: number;
      breakdown: { time: number | string; sales: number }[];
    };

    const products: NormalizedProduct[] = aggregatedResults.map((product) => {
      const rawId = product.productId;
      const id =
        rawId instanceof Types.ObjectId
          ? rawId.toString()
          : typeof rawId === "string"
            ? rawId
            : product.name;

      return {
        id,
        name: product.name,
        totalSales: product.totalSales ?? 0,
        breakdown: (product.breakdown ?? []).map((entry) => ({
          time: entry.time,
          sales: entry.sales ?? 0,
        })),
      };
    });

    const topProducts = products.slice(0, 3);
    const leastProduct = products[products.length - 1];

    const selectedProducts: NormalizedProduct[] = [...topProducts];
    const seen = new Set(selectedProducts.map((product) => product.id));
    if (leastProduct && !seen.has(leastProduct.id)) {
      selectedProducts.push(leastProduct);
    }

    const formatTime = (value: string | number): string => {
      if (period === "today") {
        const hour =
          typeof value === "number" ? value : parseInt(String(value), 10);
        if (Number.isNaN(hour)) return "00:00";
        const normalizedHour = Math.min(Math.max(hour, 0), 23);
        return `${normalizedHour.toString().padStart(2, "0")}:00`;
      }

      if (period === "week") {
        const days = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
        const dayIndex =
          typeof value === "number" ? value : parseInt(String(value), 10);
        if (Number.isNaN(dayIndex)) return String(value);
        const normalizedIndex = (((dayIndex - 1) % 7) + 7) % 7;
        return days[normalizedIndex];
      }

      return String(value);
    };

    const compareTime = (a: string | number, b: string | number): number => {
      if (period === "today") {
        const hourA = typeof a === "number" ? a : parseInt(String(a), 10);
        const hourB = typeof b === "number" ? b : parseInt(String(b), 10);
        return (
          (Number.isNaN(hourA) ? 0 : hourA) - (Number.isNaN(hourB) ? 0 : hourB)
        );
      }

      if (period === "week") {
        const parseDay = (value: string | number) => {
          const day =
            typeof value === "number" ? value : parseInt(String(value), 10);
          return Number.isNaN(day) ? 0 : day;
        };
        const orderMap: Record<number, number> = {
          1: 6,
          2: 0,
          3: 1,
          4: 2,
          5: 3,
          6: 4,
          7: 5,
        };
        const orderA = orderMap[parseDay(a)] ?? parseDay(a);
        const orderB = orderMap[parseDay(b)] ?? parseDay(b);
        return orderA - orderB;
      }

      const strA = String(a);
      const strB = String(b);
      if (strA < strB) return -1;
      if (strA > strB) return 1;
      return 0;
    };

    const chartMap = new Map<
      string,
      { rawTime: string | number; sales: Map<string, number> }
    >();

    for (const product of selectedProducts) {
      for (const entry of product.breakdown) {
        if (entry.time === undefined || entry.time === null) continue;
        const key =
          typeof entry.time === "number" ? entry.time.toString() : entry.time;
        const existing = chartMap.get(key);
        const salesValue = entry.sales ?? 0;
        if (existing) {
          existing.sales.set(product.id, salesValue);
        } else {
          chartMap.set(key, {
            rawTime: entry.time,
            sales: new Map([[product.id, salesValue]]),
          });
        }
      }
    }

    const chart = Array.from(chartMap.values())
      .sort((a, b) => compareTime(a.rawTime, b.rawTime))
      .map(({ rawTime, sales }) => ({
        time: formatTime(rawTime),
        products: selectedProducts.map((product) => ({
          name: product.name,
          sales: sales.get(product.id) ?? 0,
        })),
      }));

    return {
      period,
      chart,
      topSellingProducts: topProducts.map((product) => ({
        name: product.name,
        sales: product.totalSales,
      })),
      leastPerformingProduct: leastProduct
        ? { name: leastProduct.name, sales: leastProduct.totalSales }
        : null,
    };
  }

  private async buildCustomerInsights(
    scope: ScopeMatch,
  ): Promise<CustomerInsights> {
    // Lifetime customer segmentation based on how many orders each user has placed.
    const pipeline: PipelineStage[] = [
      {
        $match: {
          ...scope,
          isDeleted: { $ne: true },
          userId: { $ne: null },
        },
      },
      {
        $group: {
          _id: "$userId",
          orderCount: { $sum: 1 },
        },
      },
      {
        $group: {
          _id: null,
          new: {
            $sum: {
              $cond: [{ $eq: ["$orderCount", 1] }, 1, 0],
            },
          },
          returning: {
            $sum: {
              $cond: [{ $gt: ["$orderCount", 1] }, 1, 0],
            },
          },
        },
      },
      {
        $project: {
          _id: 0,
          new: 1,
          returning: 1,
        },
      },
    ];

    const [result] = await Order.aggregate<{
      new: number;
      returning: number;
    }>(pipeline);

    const newCustomers = result?.new ?? 0;
    const returningCustomers = result?.returning ?? 0;
    const totalCustomers = newCustomers + returningCustomers;

    const percentage =
      totalCustomers > 0
        ? {
            new: (newCustomers / totalCustomers) * 100,
            returning: (returningCustomers / totalCustomers) * 100,
          }
        : { new: 0, returning: 0 };

    return {
      new: newCustomers,
      returning: returningCustomers,
      percentage,
    };
  }
}

const businessAnalyticsService = new BusinessAnalyticsService();
export default businessAnalyticsService;
