import { ObjectId } from "mongoose";
import Outlet from "../../models/Outlet.model";
import VendorTransaction from "../../models/VendorTransaction.model";
import { VendorTransactionsImpl } from "../vendortransactions/vendortransactions.service";
import { OutletWalletServiceImpl } from "./outlets.wallet.service";
import { Types } from "mongoose";

class OutletEarningsServiceImpl extends OutletWalletServiceImpl {
  /**
   * Get outlet earnings stats:
   * - totalEarnings: Sum of all successful (credit: order_payment, refund) transactions for this outlet
   * - pendingPayout: Sum of all pending withdrawal transactions for this outlet
   * - withdrawableBalance: The outlet's wallet.balance (from Outlet model)
   */
  async getStats(businessId: ObjectId | string, outletId: ObjectId | string) {
    // Make sure _id and ownerId are both ObjectId for matching
    const outletObjectId =
      typeof outletId === "string" ? new Types.ObjectId(outletId) : outletId;

    const [outlet, totalEarningsAgg, pendingPayoutAgg, promotionEarningsAgg] =
      await Promise.all([
        Outlet.findOne({ _id: outletObjectId, businessId }),
        // Sum of successful credit transactions for the outlet
        VendorTransaction.aggregate([
          {
            $match: {
              ownerId: outletObjectId,
              status: "successful",
              transactionType: "credit",
              userTransactionType: { $in: ["order_payment"] },
            },
          },
          {
            $group: {
              _id: null,
              total: { $sum: "$amount" },
            },
          },
        ]),
        // Sum of pending withdrawal transactions for the outlet
        VendorTransaction.aggregate([
          {
            $match: {
              ownerId: outletObjectId,
              status: "pending",
              // userTransactionType: "withdrawal",
              transactionType: "credit",
              userTransactionType: { $in: ["order_payment"] },
            },
          },
          {
            $group: {
              _id: null,
              total: { $sum: "$amount" },
            },
          },
        ]),
        VendorTransaction.aggregate([
          {
            $match: {
              ownerId: outletObjectId,
              status: "successful",
              // userTransactionType: "withdrawal",
              transactionType: "credit",
              userTransactionType: { $in: ["referral", "loyaltypoint"] },
            },
          },
          {
            $group: {
              _id: null,
              total: { $sum: "$amount" },
            },
          },
        ]),
      ]);

    // Withdrawable balance: from the outlet's wallet.balance
    const withdrawableBalance = outlet?.wallet?.balance ?? 0;

    // Total earnings: sum of all successful credits (order_payment + refund)
    const totalEarnings = totalEarningsAgg[0]?.total ?? 0;

    // Pending payout: sum of all pending withdrawals (debit, withdrawal)
    const pendingPayout = pendingPayoutAgg[0]?.total ?? 0;
    const promotionEarnings = promotionEarningsAgg[0]?.total ?? 0;

    return {
      totalEarnings,
      pendingPayout,
      withdrawableBalance,
      promotionEarnings,
    };
  }
}

const OutletEarningsService = new OutletEarningsServiceImpl();
export default OutletEarningsService;
