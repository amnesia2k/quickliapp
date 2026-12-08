import { Model, PipelineStage } from "mongoose";
import moment from "moment";
import Driver from "../../../models/Driver.model";
import Business from "../../../models/Business.model";
import Order from "../../../models/Order.model";
import SupportTicket from "../../../models/SupportTicket.model";
import User from "../../../models/User.model";
import { AdminServiceImpl } from "../admin.service";
import PlatformTransaction from "@/api/v1/models/PlatformTransactions.model";

class AdminDashboardServiceImpl extends AdminServiceImpl {
  async getSummary() {
    const [overview, alerts, engagementFunnel, userAdoptionTrend] =
      await Promise.all([
        this.computeOverview(),
        this.computeAlerts(),
        this.computeEngagementFunnel(),
        this.computeUserAdoptionTrend(),
      ]);

    return { overview, alerts, engagementFunnel, userAdoptionTrend };
  }

  private async computeOverview() {
    const startOfToday = moment().utcOffset(1).startOf("day").toDate();
    const endOfToday = moment().utcOffset(1).endOf("day").toDate();

    const [
      activeOrders,
      revenueAgg,
      driverTypeAgg,
      activeBusinesses,
      pendingDriverVerifications,
      pendingBusinessVerifications,
    ] = await Promise.all([
      this.aggregateCount(Order, [
        {
          $match: {
            status: { $nin: ["completed", "canceled"] },
            // status: "completed",
            createdAt: { $gte: startOfToday, $lte: endOfToday },
          },
        },
      ]),
      PlatformTransaction.aggregate([
        {
          $match: {
            transactionType: "credit",
            status: "successful",
            createdAt: { $gte: startOfToday, $lte: endOfToday },
          },
        },
        {
          $group: {
            _id: "$currency",
            total: { $sum: "$netAmount" },
          },
        },
      ]),
      // Order.aggregate([
      //   {
      //     $match: {
      //       "payment.status": "successful",
      //       createdAt: { $gte: startOfToday, $lte: endOfToday },
      //     },
      //   },
      //   {
      //     $group: {
      //       _id: "$payment.currency",
      //       total: { $sum: "$payment.amount" },
      //     },
      //   },
      // ]),
      Driver.aggregate([
        { $match: { isFullyVerified: true } },
        { $group: { _id: "$driverType", count: { $sum: 1 } } },
      ]),
      this.countVerifiedBusinesses(),
      this.countPendingVerificationDrivers(),
      this.countPendingVerificationBusinesses(),
    ]);

    const riders =
      driverTypeAgg.find((item) => item._id === "rider")?.count ?? 0;
    const walkers =
      driverTypeAgg.find((item) => item._id === "walker")?.count ?? 0;
    const revenueTotal = revenueAgg.reduce(
      (sum, item) => sum + (item.total ?? 0),
      0,
    );
    const revenueCurrency = revenueAgg[0]?._id ?? "NGN";

    return {
      activeOrders,
      revenue: {
        total: revenueTotal,
        currency: revenueCurrency,
      },
      activeRidersWalkers: {
        riders,
        walkers,
        total: riders + walkers,
      },
      activeBusinesses,
      pendingVerifications: {
        drivers: pendingDriverVerifications,
        businesses: pendingBusinessVerifications,
        total: pendingDriverVerifications + pendingBusinessVerifications,
      },
    };
  }

  private async computeAlerts() {
    const [
      pendingDriversApproval,
      pendingBusinessesApproval,
      driverExpiringDocs,
      businessExpiringDocs,
      disputesAgg,
    ] = await Promise.all([
      this.countPendingApprovalDrivers(),
      this.countPendingApprovalBusinesses(),
      this.aggregateCount(Driver, [
        {
          $match: {
            $or: [
              { documentsUploaded: { $ne: true } },
              { "identityVerification.nin": { $in: [null, ""] } },
              { "identityVerification.bvn": { $in: [null, ""] } },
            ],
          },
        },
      ]),
      this.aggregateCount(Business, [
        { $match: { "verification.documentUploaded": { $ne: true } } },
      ]),
      SupportTicket.aggregate([
        {
          $match: {
            status: { $in: ["open", "in_progress"] },
            category: { $in: ["order", "delivery", "payout"] },
          },
        },
        {
          $facet: {
            total: [{ $count: "count" }],
            recent: [
              { $sort: { updatedAt: -1, createdAt: -1 } },
              { $limit: 5 },
              {
                $project: {
                  _id: 0,
                  id: { $toString: "$_id" },
                  title: { $ifNull: ["$subject", "Support ticket"] },
                  status: 1,
                  updatedAt: 1,
                },
              },
            ],
          },
        },
      ]),
    ]);

    const disputesTotal = disputesAgg?.[0]?.total?.[0]?.count ?? 0;
    const disputesRecent = disputesAgg?.[0]?.recent ?? [];

    return {
      pendingApprovals: {
        drivers: pendingDriversApproval,
        businesses: pendingBusinessesApproval,
        total: pendingDriversApproval + pendingBusinessesApproval,
      },
      expiringDocs: {
        drivers: driverExpiringDocs,
        businesses: businessExpiringDocs,
        total: driverExpiringDocs + businessExpiringDocs,
      },
      disputes: {
        total: disputesTotal,
        // recent: disputesRecent,
      },
    };
  }

  private async computeEngagementFunnel() {
    const [userFunnel, driverFunnel, businessFunnel] = await Promise.all([
      this.buildUserFunnel(),
      this.buildDriverFunnel(),
      this.buildBusinessFunnel(),
    ]);

    const stages = [
      { key: "signups", label: "Signups" },
      { key: "kycSubmitted", label: "KYC Submitted" },
      { key: "verified", label: "Verified" },
      { key: "active", label: "Active" },
    ] as const;

    const series = stages.map(({ key, label }) => ({
      stage: label,
      count: userFunnel[key] + driverFunnel[key] + businessFunnel[key],
    }));

    return {
      series,
      // byModel: {
      //   users: userFunnel,
      //   drivers: driverFunnel,
      //   businesses: businessFunnel,
      // },
    };
  }

  private async buildUserFunnel() {
    const [signups, kycSubmitted, verified] = await Promise.all([
      this.aggregateCount(User, []),
      this.aggregateCount(User, [
        {
          $match: {
            $or: [{ phoneVerified: true }, { emailVerified: true }],
          },
        },
      ]),
      this.aggregateCount(User, [
        { $match: { phoneVerified: true, emailVerified: true } },
      ]),
    ]);

    return {
      signups,
      kycSubmitted,
      verified,
      active: verified,
    };
  }

  private async buildDriverFunnel() {
    const [signups, kycSubmitted, verified] = await Promise.all([
      this.aggregateCount(Driver, []),
      this.aggregateCount(Driver, [
        {
          $match: {
            $or: [
              { documentsUploaded: true },
              { "identityVerification.nin": { $ne: null } },
              { "identityVerification.bvn": { $ne: null } },
            ],
          },
        },
      ]),
      this.countVerifiedDrivers(),
    ]);

    return {
      signups,
      kycSubmitted,
      verified,
      active: verified,
    };
  }

  private async buildBusinessFunnel() {
    const [signups, kycSubmitted, verified] = await Promise.all([
      this.aggregateCount(Business, []),
      this.aggregateCount(Business, [
        {
          $match: {
            $or: [
              { "verification.documentUploaded": true },
              { "verification.submittedAt": { $exists: true } },
            ],
          },
        },
      ]),
      this.countVerifiedBusinesses(),
    ]);

    return {
      signups,
      kycSubmitted,
      verified,
      active: verified,
    };
  }

  private async computeUserAdoptionTrend() {
    const [driverBuckets, businessBuckets, customerBuckets] = await Promise.all(
      [
        Driver.aggregate([
          { $match: { createdAt: { $ne: null } } },
          {
            $project: {
              driverType: 1,
              month: {
                $dateToString: {
                  format: "%Y-%m",
                  date: "$createdAt",
                  timezone: "Africa/Lagos",
                },
              },
            },
          },
          {
            $group: {
              _id: { month: "$month", driverType: "$driverType" },
              count: { $sum: 1 },
            },
          },
          { $sort: { "_id.month": 1 } },
        ]),
        Business.aggregate([
          { $match: { createdAt: { $ne: null } } },
          {
            $project: {
              month: {
                $dateToString: {
                  format: "%Y-%m",
                  date: "$createdAt",
                  timezone: "Africa/Lagos",
                },
              },
            },
          },
          { $group: { _id: "$month", count: { $sum: 1 } } },
          { $sort: { _id: 1 } },
        ]),
        User.aggregate([
          {
            $match: {
              createdAt: { $ne: null },
              role: "customer",
            },
          },
          {
            $project: {
              month: {
                $dateToString: {
                  format: "%Y-%m",
                  date: "$createdAt",
                  timezone: "Africa/Lagos",
                },
              },
            },
          },
          { $group: { _id: "$month", count: { $sum: 1 } } },
          { $sort: { _id: 1 } },
        ]),
      ],
    );

    return {
      riders: this.formatDriverTrend(driverBuckets, "rider"),
      walkers: this.formatDriverTrend(driverBuckets, "walker"),
      businesses: this.formatMonthlyTrend(businessBuckets),
      customers: this.formatMonthlyTrend(customerBuckets),
    };
  }

  private formatDriverTrend(
    buckets: { _id: { month: string; driverType: string }; count: number }[],
    driverType: "rider" | "walker",
  ) {
    return buckets
      .filter((item) => item._id?.driverType === driverType && item._id.month)
      .map((item) => ({ month: item._id.month, count: item.count }))
      .sort((a, b) => a.month.localeCompare(b.month));
  }

  private formatMonthlyTrend(buckets: { _id: string; count: number }[]) {
    return buckets
      .filter((item) => item._id)
      .map((item) => ({ month: item._id, count: item.count }));
  }

  private async countVerifiedDrivers() {
    return this.aggregateCount(Driver, [{ $match: { isFullyVerified: true } }]);
  }

  private async countPendingVerificationDrivers() {
    return this.aggregateCount(Driver, [
      { $match: { kycStatus: "pending", isFullyVerified: false } },
    ]);
  }

  private async countPendingApprovalDrivers() {
    return this.aggregateCount(Driver, [
      { $match: { kycStatus: "verified", isFullyVerified: false } },
    ]);
  }

  private async countVerifiedBusinesses() {
    return this.aggregateCount(Business, [
      { $match: { "verification.isFullyVerified": true } },
    ]);
  }

  private async countPendingVerificationBusinesses() {
    return this.aggregateCount(Business, [
      {
        $match: {
          "verification.kycStatus": "pending",
          "verification.isFullyVerified": false,
        },
      },
    ]);
  }

  private async countPendingApprovalBusinesses() {
    return this.aggregateCount(Business, [
      {
        $match: {
          "verification.kycStatus": "verified",
          "verification.isFullyVerified": false,
        },
      },
    ]);
  }

  private async aggregateCount<T>(
    model: Model<T>,
    pipeline: PipelineStage[],
  ): Promise<number> {
    const stages: PipelineStage[] = [...pipeline, { $count: "count" }];
    const result = await model.aggregate<{ count: number }>(stages);
    return result[0]?.count ?? 0;
  }
}

const AdminDashboardService = new AdminDashboardServiceImpl();
export default AdminDashboardService;
