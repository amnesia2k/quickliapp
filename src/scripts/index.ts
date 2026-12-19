import dotenv from "dotenv";
dotenv.config();

import initialize from "../db";
import { migrateOnboardingFee } from "./migrate-onboarding-fee";
import { backfillReferralCodes_migration } from "./migrations/backfill-referral-codes";

const main = async () => {
  try {
    console.log("Initializing database...");
    await initialize();

    console.log("Running migrations...");

    // Register migrations here
    // await migrateOnboardingFee();
    await backfillReferralCodes_migration();

    console.log("\nAll migrations completed successfully.");
    process.exit(0);
  } catch (error) {
    console.error("\nMigration suite failed:", error);
    process.exit(1);
  }
};

main();
