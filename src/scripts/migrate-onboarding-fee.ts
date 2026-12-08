import Business from "../api/v1/models/Business.model";
import Outlet from "../api/v1/models/Outlet.model";

export const migrateOnboardingFee = async () => {
  console.log("Starting migration: onboardingFeePaid...");

  const businesses = await Business.find({});
  console.log(`Found ${businesses.length} businesses to process.`);

  let updatedCount = 0;
  let skippedCount = 0;

  for (const business of businesses) {
    if (business.onboardingFeePaid) {
      console.log(`Skipping Business: ${business.name} (Already paid)`);
      skippedCount++;
      continue;
    }

    // Check if any outlet has paid
    const paidOutlet = await Outlet.findOne({
      businessId: business._id,
      onboardingFeePaid: true,
    });

    if (paidOutlet) {
      business.onboardingFeePaid = true;
      await business.save();
      console.log(
        `Updated Business: ${business.name} (Based on Outlet: ${paidOutlet.name})`,
      );
      updatedCount++;
    } else {
      console.log(`No paid outlet found for Business: ${business.name}`);
    }
  }

  console.log("\nMigration completed!");
  console.log(`Total Businesses: ${businesses.length}`);
  console.log(`Updated: ${updatedCount}`);
  console.log(`Already Paid/Skipped: ${skippedCount}`);
};
