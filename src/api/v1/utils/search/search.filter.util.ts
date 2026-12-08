/**
 * Build a reusable MongoDB/Mongoose search filter using a case-insensitive RegExp.
 *
 * - Accepts any `query`-like source (e.g., Express `req.query`) and optional `fields`.
 * - Trims the `search` value, safely escapes it, and builds a case-insensitive RegExp.
 * - Returns a filter safe for both `.find()` and aggregation `$match` stages.
 * - Defaults to searching in ["name", "description"].
 * - Returns `null` when `query.search` is missing, not a string, or empty after trimming.
 *
 * Example (Aggregation):
 * const searchFilter = buildSearchFilter(req.query);
 * const pipeline: PipelineStage[] = [
 *   ...(searchFilter ? [{ $match: searchFilter }] : []),
 *   { $sort: { createdAt: -1 } },
 *   { $limit: 20 },
 * ];
 *
 * Example (Mongoose Query):
 * const searchFilter = buildSearchFilter(req.query);
 * const filter = searchFilter ? { ...searchFilter } : {};
 * const results = await Business.find(filter).lean();
 */
export function buildSearchFilter(
  query: any,
  fields?: string[],
): Record<string, any> | null {
  const rawSearch = typeof query?.search === "string" ? query.search : "";
  const searchTerm = rawSearch.trim();

  if (!searchTerm) return null;

  const validatedFields = Array.isArray(fields)
    ? fields.filter(
        (f): f is string => typeof f === "string" && f.trim().length > 0,
      )
    : [];

  const searchFields =
    validatedFields.length > 0 ? validatedFields : ["name", "description"];
  const uniqueFields = Array.from(new Set(searchFields));

  // Escape regex special characters to ensure safe substring matching
  const escaped = escapeRegExp(searchTerm);
  const searchRegex = new RegExp(escaped, "i");

  const orConditions = uniqueFields.map((field) => ({
    [field]: { $regex: searchRegex },
  }));

  return { $or: orConditions };
}

/**
 * Escape special characters in a string to use it safely inside a RegExp.
 */
function escapeRegExp(input: string): string {
  return input.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}
