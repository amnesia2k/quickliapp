export interface OverviewMetrics {
  totalOrders: number;
  activeCustomers: number;
  activeRiders: number;
  activeVendors: number;
  totalRevenue: number;
}

export interface DailyPerformanceEntry {
  dayOfWeek: number;
  total: number;
  completed: number;
  failed: number;
}

export interface OrderPerformanceMetrics {
  totals: {
    total: number;
    completed: number;
    canceled: number;
    failed: number;
  };
  successRate: number;
  averageDeliveryTimeMinutes: number;
  dailyPerformance: DailyPerformanceEntry[];
}

export interface DistributionEntry {
  amount: number;
  percentage: number;
}

export interface FinancialOverview {
  netRevenue: number;
  refunds: number;
  payouts: {
    vendors: number;
    riders: number;
    total: number;
  };
  revenueDistribution: {
    platform: DistributionEntry;
    vendors: DistributionEntry;
    riders: DistributionEntry;
  };
}

export interface CustomerInsightsReport {
  newSignups: number;
  returningUsers: number;
  averageSpendPerUser: number;
  refundRequests: {
    tickets: number;
    transactions: number;
    total: number;
  };
  topLocations: Array<{ location: string; orderCount: number }>;
}

export interface RiderPerformanceReport {
  activeRiders: number;
  averageTripsPerWeek: number;
  averageEarningPerWeek: number;
  complaints: number;
  topRiders: Array<{
    driverId: string;
    name: string;
    driverType?: string;
    trips: number;
    lastTripAt: Date | null;
  }>;
}

export interface SupportCategoryReport {
  key: string;
  label: string;
  count: number;
  resolved: number;
  resolvedPercentage: number;
  status: "Excellent" | "Good" | "Poor";
}

export interface SupportAndDisputesOverview {
  totals: {
    total: number;
    resolved: number;
    resolvedPercentage: number;
  };
  categories: SupportCategoryReport[];
}

export interface AnalyticsReport {
  overview: OverviewMetrics;
  orderPerformance: OrderPerformanceMetrics;
  financials: FinancialOverview;
  customerInsights: CustomerInsightsReport;
  riderPerformance: RiderPerformanceReport;
  supportAndDisputes: SupportAndDisputesOverview;
}
