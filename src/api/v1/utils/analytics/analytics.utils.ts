import {
  AnalyticsDateRange,
  AnalyticsPeriod,
  OrderSummaryPoint,
} from "@/api/v1/types/analytics.type";

const MS_PER_DAY = 86_400_000;

export const ANALYTICS_TIMEZONE = "Africa/Lagos";
export const ANALYTICS_PERIODS: AnalyticsPeriod[] = ["today", "week", "month"];

export const isAnalyticsPeriod = (value: unknown): value is AnalyticsPeriod =>
  typeof value === "string" && (ANALYTICS_PERIODS as string[]).includes(value);

const getTimezoneOffsetMinutes = (
  timeZone: string,
  referenceDate = new Date(),
) => {
  const formatter = new Intl.DateTimeFormat("en-US", {
    timeZone,
    timeZoneName: "shortOffset",
    hour: "2-digit",
    minute: "2-digit",
  });

  const parts = formatter
    .formatToParts(referenceDate)
    .find((part) => part.type === "timeZoneName");

  const value = parts?.value ?? "GMT";
  const match = value.match(/GMT([+-]\d{1,2})(?::(\d{2}))?/);

  if (!match) {
    return -referenceDate.getTimezoneOffset();
  }

  const [, hourPart, minutePart] = match;
  const sign = hourPart.startsWith("-") ? -1 : 1;
  const hours = Math.abs(parseInt(hourPart, 10));
  const minutes = minutePart ? parseInt(minutePart, 10) : 0;

  return sign * (hours * 60 + minutes);
};

const startOfDay = (date: Date, offsetMinutes: number): Date => {
  const offsetMs = offsetMinutes * 60 * 1000;
  const startMs =
    Math.floor((date.getTime() + offsetMs) / MS_PER_DAY) * MS_PER_DAY;
  return new Date(startMs - offsetMs);
};

const endOfDay = (date: Date, offsetMinutes: number): Date => {
  const start = startOfDay(date, offsetMinutes);
  return new Date(start.getTime() + MS_PER_DAY - 1);
};

export const getDateRange = (
  period: AnalyticsPeriod,
  timeZone = ANALYTICS_TIMEZONE,
): AnalyticsDateRange => {
  const now = new Date();
  const offsetMinutes = getTimezoneOffsetMinutes(timeZone, now);
  const offsetMs = offsetMinutes * 60 * 1000;

  const localNowMs = now.getTime() + offsetMs;
  const localNow = new Date(localNowMs);

  const todayStart = startOfDay(now, offsetMinutes);
  const todayEnd = endOfDay(now, offsetMinutes);

  if (period === "today") {
    return { start: todayStart, end: todayEnd };
  }

  if (period === "week") {
    const localDayOfWeek = localNow.getUTCDay();
    const daysSinceMonday = (localDayOfWeek + 6) % 7;
    const startLocalMs =
      Math.floor(localNowMs / MS_PER_DAY) * MS_PER_DAY -
      daysSinceMonday * MS_PER_DAY;
    const start = new Date(startLocalMs - offsetMs);
    return { start, end: todayEnd };
  }

  // month
  const year = localNow.getUTCFullYear();
  const month = localNow.getUTCMonth();
  const startLocalMs = Date.UTC(year, month, 1);
  const start = new Date(startLocalMs - offsetMs);
  return { start, end: todayEnd };
};

export const getPreviousDayRange = (
  timeZone = ANALYTICS_TIMEZONE,
): AnalyticsDateRange => {
  const today = getDateRange("today", timeZone);
  const start = new Date(today.start.getTime() - MS_PER_DAY);
  const end = new Date(today.start.getTime() - 1);
  return { start, end };
};

export const getDayRangeForDate = (
  date: Date,
  timeZone = ANALYTICS_TIMEZONE,
): AnalyticsDateRange => {
  const offsetMinutes = getTimezoneOffsetMinutes(timeZone, date);
  return {
    start: startOfDay(date, offsetMinutes),
    end: endOfDay(date, offsetMinutes),
  };
};

const parseAnalyticsDateInput = (value?: string): Date | undefined => {
  if (!value) return undefined;
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? undefined : parsed;
};

export const resolveDailyComparisonDates = (
  tDateInput?: string,
  yDateInput?: string,
  timeZone = ANALYTICS_TIMEZONE,
): {
  target: { label: string; range: AnalyticsDateRange };
  comparison: { label: string; range: AnalyticsDateRange };
} => {
  const fallbackTargetDate = new Date();
  const parsedTarget = parseAnalyticsDateInput(tDateInput);
  const targetDate = parsedTarget ?? fallbackTargetDate;
  const targetLabel = parsedTarget
    ? tDateInput!
    : fallbackTargetDate.toISOString();

  const parsedComparison = parseAnalyticsDateInput(yDateInput);
  const fallbackComparisonDate = new Date(targetDate.getTime() - MS_PER_DAY);
  const comparisonDate = parsedComparison ?? fallbackComparisonDate;
  const comparisonLabel = parsedComparison
    ? yDateInput!
    : fallbackComparisonDate.toISOString();

  return {
    target: {
      label: targetLabel,
      range: getDayRangeForDate(targetDate, timeZone),
    },
    comparison: {
      label: comparisonLabel,
      range: getDayRangeForDate(comparisonDate, timeZone),
    },
  };
};

export const buildHourlySeries = (
  hourlyData: { hour: number; count: number }[],
): OrderSummaryPoint[] => {
  return hourlyData
    .filter(
      (item): item is { hour: number; count: number } =>
        typeof item.hour === "number",
    )
    .sort((a, b) => a.hour - b.hour)
    .map((item) => {
      const hour = Math.min(Math.max(item.hour, 0), 23);
      return {
        time: `${hour.toString().padStart(2, "0")}:00`,
        count: item.count ?? 0,
      };
    });
};

export const sortSeriesChronologically = <T extends { time: string }>(
  series: T[],
): T[] =>
  [...series].sort((a, b) => (a.time < b.time ? -1 : a.time > b.time ? 1 : 0));
