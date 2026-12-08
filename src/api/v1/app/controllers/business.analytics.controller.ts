import { Request, Response } from "express";
import respond from "../../utils/respond";
import businessAnalyticsService from "../../services/business/business.analytics.service";

export const getAnalytics = async (req: Request, res: Response) => {
  const { businessId } = req.params;
  const { period, tDate, yDate } = req.query;

  const normalizeDateParam = (value: unknown): string | undefined => {
    if (typeof value === "string") return value;
    if (Array.isArray(value)) {
      const firstString = value.find(
        (item): item is string => typeof item === "string",
      );
      return firstString;
    }
    return undefined;
  };

  // Safely normalize the period param
  const normalizedPeriod: "today" | "week" | "month" = (() => {
    if (
      typeof period === "string" &&
      ["today", "week", "month"].includes(period)
    ) {
      return period as "today" | "week" | "month";
    }
    if (Array.isArray(period)) {
      const found = period.find((p): p is "today" | "week" | "month" =>
        ["today", "week", "month"].includes(p as string),
      );
      return found ?? "today";
    }
    return "today";
  })();

  const analytics = await businessAnalyticsService.getBusinessAnalytics(
    businessId,
    {
      period: normalizedPeriod,
      tDate: normalizeDateParam(tDate),
      yDate: normalizeDateParam(yDate),
    },
  );

  respond(res, 200, "Business analytics retrieved successfully", analytics);
};
