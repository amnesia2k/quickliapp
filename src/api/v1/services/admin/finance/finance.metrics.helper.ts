import { PipelineStage } from "mongoose";
import { AnalyticsDateRange } from "@/api/v1/types/analytics.type";
import {
  ANALYTICS_TIMEZONE,
  getDayRangeForDate,
} from "@/api/v1/utils/analytics/analytics.utils";

/* ------------------------------------------------------------------ */
/*  Constants                                                         */
/* ------------------------------------------------------------------ */

const MONTH_LABELS = [
  { index: 1, label: "Jan" },
  { index: 2, label: "Feb" },
  { index: 3, label: "Mar" },
  { index: 4, label: "Apr" },
  { index: 5, label: "May" },
  { index: 6, label: "Jun" },
  { index: 7, label: "Jul" },
  { index: 8, label: "Aug" },
  { index: 9, label: "Sep" },
  { index: 10, label: "Oct" },
  { index: 11, label: "Nov" },
  { index: 12, label: "Dec" },
] as const;

const WEEKDAY_LABELS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

/* ------------------------------------------------------------------ */
/*  Types                                                             */
/* ------------------------------------------------------------------ */

export type TrendGranularity = "year" | "month" | "day" | "weekday" | "hour";

interface TrendSlot {
  index: number;
  label: string;
}

/* ------------------------------------------------------------------ */
/*  Slot builders                                                     */
/* ------------------------------------------------------------------ */

function buildMonthSlots(): TrendSlot[] {
  return MONTH_LABELS.map((m) => ({ index: m.index, label: m.label }));
}

function buildDaySlots(daysInMonth: number): TrendSlot[] {
  return Array.from({ length: daysInMonth }, (_, i) => ({
    index: i + 1,
    label: `${i + 1}`,
  }));
}

function buildWeekdaySlots(): TrendSlot[] {
  // Mongo $dayOfWeek: 1=Sun … 7=Sat. Reorder: Mon–Sun
  return [2, 3, 4, 5, 6, 7, 1].map((d) => ({
    index: d,
    label: WEEKDAY_LABELS[d - 1],
  }));
}

function buildHourSlots(): TrendSlot[] {
  return Array.from({ length: 24 }, (_, i) => ({
    index: i,
    label: `${i.toString().padStart(2, "0")}:00`,
  }));
}

export function resolveGranularitySlots(
  granularity: TrendGranularity,
  range?: AnalyticsDateRange,
): TrendSlot[] {
  switch (granularity) {
    case "month":
      return buildMonthSlots();
    case "day": {
      if (range) {
        const d = new Date(range.start.getTime() + 60_000);
        const days = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();
        return buildDaySlots(days);
      }
      return buildDaySlots(31);
    }
    case "weekday":
      return buildWeekdaySlots();
    case "hour":
      return buildHourSlots();
    default:
      return buildMonthSlots();
  }
}

/* ------------------------------------------------------------------ */
/*  Year range helper                                                 */
/* ------------------------------------------------------------------ */

export const buildYearRangeForTimezone = (
  timeZone = ANALYTICS_TIMEZONE,
): { year: number; range: AnalyticsDateRange } => {
  const tzDate = new Date(
    new Intl.DateTimeFormat("en-US", {
      timeZone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).format(new Date()),
  );
  const year = tzDate.getFullYear();
  const startOfYear = getDayRangeForDate(
    new Date(Date.UTC(year, 0, 1)),
    timeZone,
  ).start;
  const startOfNextYear = getDayRangeForDate(
    new Date(Date.UTC(year + 1, 0, 1)),
    timeZone,
  ).start;
  return {
    year,
    range: { start: startOfYear, end: new Date(startOfNextYear.getTime() - 1) },
  };
};

/* ------------------------------------------------------------------ */
/*  Trend sub-pipeline stages (for use INSIDE $facet)                 */
/*  No initial $match — the parent pipeline handles that.             */
/* ------------------------------------------------------------------ */

const dateGroupKey: Record<TrendGranularity, (tz: string) => object> = {
  year: (tz) => ({ $year: { date: "$createdAt", timezone: tz } }),
  month: (tz) => ({ $month: { date: "$createdAt", timezone: tz } }),
  day: (tz) => ({ $dayOfMonth: { date: "$createdAt", timezone: tz } }),
  weekday: (tz) => ({ $dayOfWeek: { date: "$createdAt", timezone: tz } }),
  hour: (tz) => ({ $hour: { date: "$createdAt", timezone: tz } }),
};

/**
 * Build trend sub-pipeline stages for use inside a $facet.
 * Includes an optional leading $match for status filtering.
 * For "year" granularity, slots are discovered dynamically.
 * For all others, slots define the fixed x-axis frame.
 */
export function buildTrendSubPipeline(opts: {
  granularity: TrendGranularity;
  slots?: TrendSlot[];
  statusMatch?: Record<string, unknown>;
  timezone?: string;
}): PipelineStage.FacetPipelineStage[] {
  const tz = opts.timezone ?? ANALYTICS_TIMEZONE;
  const stages: PipelineStage.FacetPipelineStage[] = [];

  if (opts.statusMatch) {
    stages.push({
      $match: opts.statusMatch,
    } as PipelineStage.FacetPipelineStage);
  }

  stages.push(
    {
      $group: {
        _id: dateGroupKey[opts.granularity](tz),
        total: { $sum: { $ifNull: ["$amount", 0] } },
      },
    } as PipelineStage.FacetPipelineStage,
    { $sort: { _id: 1 } } as PipelineStage.FacetPipelineStage,
  );

  if (opts.granularity === "year") {
    // Dynamic slots: just push label + amount directly
    stages.push(
      {
        $group: {
          _id: null,
          trend: { $push: { label: { $toString: "$_id" }, amount: "$total" } },
        },
      } as PipelineStage.FacetPipelineStage,
      { $project: { _id: 0, trend: 1 } } as PipelineStage.FacetPipelineStage,
    );
  } else {
    // Fixed slots: map results onto the slot array
    const slots = opts.slots ?? [];
    stages.push(
      {
        $group: {
          _id: null,
          buckets: { $push: { k: "$_id", v: "$total" } },
        },
      } as PipelineStage.FacetPipelineStage,
      { $addFields: { slots } } as PipelineStage.FacetPipelineStage,
      {
        $project: {
          _id: 0,
          trend: {
            $map: {
              input: "$slots",
              as: "slot",
              in: {
                label: "$$slot.label",
                amount: {
                  $let: {
                    vars: {
                      match: {
                        $arrayElemAt: [
                          {
                            $filter: {
                              input: "$buckets",
                              as: "b",
                              cond: { $eq: ["$$b.k", "$$slot.index"] },
                            },
                          },
                          0,
                        ],
                      },
                    },
                    in: { $ifNull: ["$$match.v", 0] },
                  },
                },
              },
            },
          },
        },
      } as PipelineStage.FacetPipelineStage,
    );
  }

  return stages;
}

/* ------------------------------------------------------------------ */
/*  Settlement bucket projection                                      */
/* ------------------------------------------------------------------ */

export const buildSettlementBucketProjection = (
  statusField = "$status",
): Record<string, unknown> => ({
  $switch: {
    branches: [
      { case: { $eq: [statusField, "successful"] }, then: "completed" },
      {
        case: {
          $in: [statusField, ["pending", "processing", "scheduled", "otp"]],
        },
        then: "pending",
      },
      {
        case: { $in: [statusField, ["failed", "declined", "reversed"]] },
        then: "failed",
      },
    ],
    default: "pending",
  },
});

/* ------------------------------------------------------------------ */
/*  Zero series builder                                               */
/* ------------------------------------------------------------------ */

export const buildZeroTrend = (
  granularity: TrendGranularity = "month",
  range?: AnalyticsDateRange,
) => {
  if (granularity === "year") return [];
  return resolveGranularitySlots(granularity, range).map((s) => ({
    label: s.label,
    amount: 0,
  }));
};
