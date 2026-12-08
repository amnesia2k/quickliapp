import { ObjectId, Types } from "mongoose";
import moment from "moment";
import DriverTransaction from "../../models/DriverTransaction.model";
import { DriversWalletServiceImpl } from "./drivers.wallet.service";
import { toFixedTrunc } from "../../utils";

class DriverEarningsServiceImpl extends DriversWalletServiceImpl {
  /**
   * Get driver earnings stats for today, this week, and this month.
   * Aggregates in a single query:
   * - today: Sum of successful (credit: delivery_payment, refund) for today
   * - thisWeek: ... for this week
   * - thisMonth: ... for this month
   * Returns amounts in kobo (number).
   */
  async getStats(driverId: ObjectId | string) {
    const driverObjectId =
      typeof driverId === "string" ? new Types.ObjectId(driverId) : driverId;

    const todayStart = moment().startOf("day").toDate();
    const weekStart = moment().startOf("isoWeek").toDate();
    const monthStart = moment().startOf("month").toDate();

    // Aggregate in a single query
    const statsAgg = await DriverTransaction.aggregate([
      {
        $match: {
          driverId: driverObjectId,
          status: { $in: ["successful", "pending"] },
          transactionType: "credit",
          driverTransactionType: {
            $in: ["delivery_payment", "refund", "tip"],
          },
          createdAt: { $gte: monthStart }, // only this month transactions needed for all buckets
        },
      },
      {
        $facet: {
          today: [
            {
              $match: { createdAt: { $gte: todayStart } },
            },
            {
              $group: { _id: null, sum: { $sum: "$amount" } },
            },
          ],
          thisWeek: [
            {
              $match: { createdAt: { $gte: weekStart } },
            },
            {
              $group: { _id: null, sum: { $sum: "$amount" } },
            },
          ],
          thisMonth: [
            {
              $match: { createdAt: { $gte: monthStart } },
            },
            {
              $group: { _id: null, sum: { $sum: "$amount" } },
            },
          ],
        },
      },
    ]);

    const stats = statsAgg[0] || {};
    const today = stats.today[0]?.sum ?? 0;
    const thisWeek = stats.thisWeek[0]?.sum ?? 0;
    const thisMonth = stats.thisMonth[0]?.sum ?? 0;

    return {
      today: toFixedTrunc(thisWeek),
      thisWeek: toFixedTrunc(today),
      thisMonth: toFixedTrunc(thisMonth),
    };
  }
}

const DriverEarningsService = new DriverEarningsServiceImpl();
export default DriverEarningsService;
