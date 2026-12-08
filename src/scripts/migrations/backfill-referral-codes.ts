/**
 * Migration: Backfill Referral Codes
 *
 * Finds all Users, Drivers, and Businesses that do not yet have a referralCode
 * and generates one for each using the same `generateReferralCode()` utility
 * used throughout the rest of the codebase.
 *
 * Run with:
 *   npm run migrate
 *
 * Registered in: src/scripts/index.ts
 */

import { Model, Document } from "mongoose";
import User from "../../api/v1/models/User.model";
import Driver from "../../api/v1/models/Driver.model";
import Business from "../../api/v1/models/Business.model";
import { generateReferralCode } from "../../api/v1/utils";

const BATCH_SIZE = 100;

// ─── Helpers ─────────────────────────────────────────────────────────────────

function log(msg: string) {
  console.log(`[backfill-referral-codes] ${msg}`);
}

/**
 * Generic backfill function that works across any Mongoose model that has
 * a `referralCode` field.  Processes documents in batches to keep memory
 * usage predictable on large collections.
 *
 * @param Model   - The Mongoose model to operate on
 * @param label   - Human-readable name used in log output (e.g. "User")
 */
async function backfillReferralCodes<T extends Document>(
  Model: Model<T>,
  label: string,
): Promise<{ found: number; updated: number; failed: number }> {
  let totalFound = 0;
  let totalUpdated = 0;
  let totalFailed = 0;
  let skip = 0;

  log(`Starting backfill for ${label}s …`);

  // eslint-disable-next-line no-constant-condition
  while (true) {
    // Find a batch of documents missing a referralCode
    const batch = await (Model as any)
      .find({
        $or: [
          { referralCode: { $exists: false } },
          { referralCode: null },
          { referralCode: "" },
        ],
      })
      .select("_id referralCode")
      .limit(BATCH_SIZE)
      .skip(skip)
      .lean();

    if (!batch || batch.length === 0) break;

    totalFound += batch.length;

    // Build bulk-write operations — one updateOne per document
    const bulkOps = batch.map((doc: any) => ({
      updateOne: {
        filter: { _id: doc._id },
        update: {
          $set: {
            referralCode: generateReferralCode(),
            referralApplied: false,
          },
        },
      },
    }));

    try {
      const result = await (Model as any).bulkWrite(bulkOps, {
        ordered: false, // continue even if individual ops fail
      });
      totalUpdated += result.modifiedCount ?? 0;
      log(
        `  ${label} batch [skip=${skip}]: ${result.modifiedCount}/${batch.length} updated`,
      );
    } catch (err: any) {
      totalFailed += batch.length;
      log(`  ⚠️  ${label} batch [skip=${skip}] error: ${err?.message}`);
    }

    // If the batch was smaller than BATCH_SIZE we've reached the end
    if (batch.length < BATCH_SIZE) break;

    // Advance cursor.  Because we used $exists: false / null / "" as the
    // filter and we just set the field for this batch, those docs will no
    // longer appear in the next query — so we don't need skip at all in
    // practice.  We keep it as a safety net in case bulkWrite partially fails.
    skip += batch.length;
  }

  log(
    `${label} backfill complete — found: ${totalFound}, updated: ${totalUpdated}, failed: ${totalFailed}`,
  );

  return { found: totalFound, updated: totalUpdated, failed: totalFailed };
}

// ─── Main ─────────────────────────────────────────────────────────────────────

export async function backfillReferralCodes_migration() {
  log("=".repeat(60));
  log("Backfill Referral Codes — starting");
  log("=".repeat(60));

  const results: Record<
    string,
    { found: number; updated: number; failed: number }
  > = {};

  // 1. Users (customers)
  results["User"] = await backfillReferralCodes(User, "User");

  // 2. Drivers (riders)
  results["Driver"] = await backfillReferralCodes(Driver, "Driver");

  // 3. Businesses (vendors)
  results["Business"] = await backfillReferralCodes(Business, "Business");

  // ── Summary ────────────────────────────────────────────────────────────────
  log("=".repeat(60));
  log("Summary:");
  let grandTotal = 0;
  for (const [entity, stats] of Object.entries(results)) {
    log(
      `  ${entity.padEnd(10)} — found: ${stats.found}, updated: ${stats.updated}, failed: ${stats.failed}`,
    );
    grandTotal += stats.updated;
  }
  log(`  ${"TOTAL".padEnd(10)} — ${grandTotal} referral codes generated`);
  log("=".repeat(60));
}
