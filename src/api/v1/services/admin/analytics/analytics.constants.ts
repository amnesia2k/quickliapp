export const COMMISSION_SPLIT = {
  platform: 0.15,
  vendors: 0.7,
  riders: 0.15,
} as const;

export const DAY_LABELS = [
  "",
  "Sunday",
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
] as const;

export const RESOLVED_STATUSES = ["resolved", "closed"] as const;
export const TOP_RIDER_LIMIT = 3;
export const MS_PER_WEEK = 7 * 24 * 60 * 60 * 1000;
