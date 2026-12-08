export type AnalyticsPeriod = "today" | "week" | "month";

export interface AnalyticsDateRange {
  start: Date;
  end: Date;
}

export interface AnalyticsMetrics {
  totalOrders: number;
  totalSales: number;
  newCustomers: number;
  canceledOrders: number;
}

export interface OrderSummaryPoint {
  time: string;
  count: number;
}

export type OrderSummarySeries = Record<string, OrderSummaryPoint[]>;

export interface TopDeliveryLocation {
  location: string;
  orderCount: number;
}

export interface SalesBreakdownPoint {
  time: string;
  amount: number;
}

export interface SalesBreakdownSeries {
  period: AnalyticsPeriod;
  data: SalesBreakdownPoint[];
}

export interface CustomerInsights {
  returning: number;
  new: number;
  percentage: {
    returning: number;
    new: number;
  };
}

export interface ProductPerformanceProduct {
  name: string;
  sales: number;
}

export interface ProductPerformanceChartPoint {
  time: string;
  products: ProductPerformanceProduct[];
}

export interface ProductPerformance {
  period: AnalyticsPeriod;
  chart: ProductPerformanceChartPoint[];
  topSellingProducts: ProductPerformanceProduct[];
  leastPerformingProduct: ProductPerformanceProduct | null;
}

export interface AnalyticsResponse {
  metrics: AnalyticsMetrics;
  orderSummary: OrderSummarySeries;
  topDeliveryLocations: TopDeliveryLocation[];
  salesBreakdown: SalesBreakdownSeries;
  customerInsights: CustomerInsights;
  productPerformance: ProductPerformance;
}
