import { AnalyticsDateRange } from "@/api/v1/types/analytics.type";
import { DAY_LABELS, MS_PER_WEEK } from "./analytics.constants";

export function buildDateMatch(
  range?: AnalyticsDateRange,
  field = "createdAt",
): Record<string, unknown> {
  if (!range) return {};
  return {
    [field]: {
      $gte: range.start,
      $lte: range.end,
    },
  };
}

export function buildOrderMatch(
  range?: AnalyticsDateRange,
): Record<string, unknown> {
  return {
    isDeleted: { $ne: true },
    ...buildDateMatch(range),
  };
}

export function buildTransactionMatch(
  range?: AnalyticsDateRange,
): Record<string, unknown> {
  return {
    ...buildDateMatch(range),
  };
}

export function buildTicketMatch(
  range?: AnalyticsDateRange,
): Record<string, unknown> {
  return {
    ...buildDateMatch(range),
  };
}

export function resolveDayLabel(day: number): string {
  return DAY_LABELS[day] ?? "Unknown";
}

export function weeksBetween(start?: Date, end?: Date): number {
  if (!start || !end) return 1;
  const diff = end.getTime() - start.getTime();
  if (diff <= 0) return 1;
  const weeks = diff / MS_PER_WEEK;
  return weeks < 1 ? 1 : weeks;
}

export function resolveHealthStatus(
  value: number,
): "Excellent" | "Good" | "Poor" {
  if (value >= 85) return "Excellent";
  if (value >= 60) return "Good";
  return "Poor";
}

export function getDriverReferenceExpression(): Record<string, unknown> {
  return {
    $ifNull: [
      "$driverId",
      {
        $ifNull: [
          "$assignedDriverId",
          {
            $ifNull: ["$courierId", "$delivery.driverId"],
          },
        ],
      },
    ],
  } as Record<string, unknown>;
}

export default {
  buildDateMatch,
  buildOrderMatch,
  buildTransactionMatch,
  buildTicketMatch,
  resolveDayLabel,
  weeksBetween,
  resolveHealthStatus,
  getDriverReferenceExpression,
};
