import Business, { IBusiness } from "../../../models/Business.model";
import {
  CustomError,
  getFirstNameForEmail,
  sanitizeForm,
} from "../../../utils";
import { AggregatePaginateResult, ObjectId, Types } from "mongoose";
import { BusinessService } from "../../business/business.service";
import { buildSearchFilter } from "../../../utils/search/search.filter.util";
import Vendor from "../../../models/Vendor.model";
import emailEmitter, { EmailEvents } from "../../../events/email/email.event";
import ENV from "@/api/v1/constants/env.constant";
import { normalizeBaseUrl } from "../../../utils/url";
import { ILocation } from "@/api/v1/models/User.model";
import { FeeType } from "@/api/v1/models/Settings.model";
import Outlet, { IOutlet } from "../../../models/Outlet.model";
import VendorTransaction from "../../../models/VendorTransaction.model";
import Referral from "../../../models/Referral.model";
import SettingsService from "../../settings/settings.service";
import cacheManager from "../../cache/cache.manager";
import { DEFAULT_SETTINGS } from "../../settings/settings.defaults";
import moment from "moment";

interface BusinessFilters {
  status?: string;
  kycStatus?: string;
  businessType?: string;
  businessCategory?: string;
  country?: string;
  location?: string;
  dateJoined?: string;
  hasProducts?: "true" | "false";
  search?: string;
  [key: string]: any;
}

type UpdateBusinessDataDTO = {
  name?: string;
  email?: string;
  phone?: string;
  category?: string;
  description?: string;
  businessType?: "vendor" | "business" | "single" | "multiple";
  businessCategory?: "restaurant" | "grocery" | "other";
  logoUrl?: string;
  businessEntityType?:
    | "private_limited_liability_company"
    | "business_name_enterprise"
    | "sole_proprietorship"
    | "partnership_llp"
    | "cooperative_society_association"
    | "public_limited_company"
    | "not_yet_registered";

  country?: string;
  location?: ILocation;
};

type UpdateOutletDataDTO = {
  name?: string;
  phone?: string;
  email?: string;
  location?: ILocation;
  image?: string;
  status?: "active" | "inactive";
  online?: boolean;
  openingHours?: {
    day: string;
    open: string;
    close: string;
  }[];
  visible?: boolean;
  isHq?: boolean;
};

type UpdateBusinessCommissionDataDTO = {
  commission: {
    commissionType: FeeType;
    value: number;
  };
};

class AdminBusinessServiceImpl extends BusinessService {
  private readonly emailRateLimitDelayMs = 2000;

  /**
   * List all businesses with filters and pagination.
   * @param filters - Filter options for querying businesses.
   * @param options - Pagination options: { page, limit }
   */
  async listBusinesses(
    filters: BusinessFilters = {},
    options: { page?: number; limit?: number } = {},
  ): Promise<AggregatePaginateResult<IBusiness>> {
    const match: any = {};

    // Filtering (unchanged, matches your spec)
    if (filters.status) {
      match.status = filters.status;
    }
    if (filters.kycStatus) {
      match["verification.kycStatus"] = filters.kycStatus;
    }
    if (filters.businessType) {
      match.businessType = filters.businessType;
    }
    if (filters.businessCategory) {
      match.businessCategory = filters.businessCategory;
    }
    if (filters.country) {
      match.country = filters.country;
    }

    // Apply text search on location (city, state, country, address)
    if (filters.location) {
      const locationRegex = new RegExp(filters.location, "i");
      match.$or = match.$or || [];
      match.$or.push(
        { "location.city": { $regex: locationRegex } },
        { "location.state": { $regex: locationRegex } },
        { "location.country": { $regex: locationRegex } },
        { "location.address": { $regex: locationRegex } },
      );
    }

    // Apply strict date filter via bounds
    if (filters.dateJoined) {
      const date = moment(filters.dateJoined);
      // Ensure we query specifically within the bounds of that day
      const startOfDay = date.startOf("day").toDate();
      const endOfDay = moment(filters.dateJoined).endOf("day").toDate();
      match.createdAt = { $gte: startOfDay, $lte: endOfDay };
    }

    const limit = options.limit && options.limit > 0 ? options.limit : 20;
    const page = options.page && options.page > 0 ? options.page : 1;

    // Use broader search fields
    const searchFilter = buildSearchFilter({ search: filters.search }, [
      "name",
      "email",
      "phone",
    ]);

    // Build aggregation stages according to the match conditions and sort
    const filterStages: any[] = [{ $match: match }];

    if (searchFilter) {
      filterStages.push({ $match: searchFilter });
    }

    filterStages.push(
      {
        $lookup: {
          from: "products",
          let: { businessId: "$_id" },
          pipeline: [
            { $match: { $expr: { $eq: ["$businessId", "$$businessId"] } } },
            { $count: "count" },
          ],
          as: "productCountData",
        },
      },
      {
        $addFields: {
          productCount: {
            $ifNull: [{ $arrayElemAt: ["$productCountData.count", 0] }, 0],
          },
        },
      },
      {
        $lookup: {
          from: "referrals",
          let: { businessId: "$_id" },
          pipeline: [
            {
              $match: {
                $expr: {
                  $and: [
                    { $eq: ["$userId", "$$businessId"] },
                    { $eq: ["$userType", "vendor"] },
                  ],
                },
              },
            },
            { $count: "count" },
          ],
          as: "referralCountData",
        },
      },
      {
        $addFields: {
          referrals: {
            $ifNull: [{ $arrayElemAt: ["$referralCountData.count", 0] }, 0],
          },
        },
      },
      {
        $project: {
          productCountData: 0,
          referralCountData: 0,
        },
      },
    );

    // Filter by hasProducts: "true" = businesses with products, "false" = without
    if (filters.hasProducts === "true") {
      filterStages.push({
        $match: { productCount: { $gt: 0 } },
      });
    } else if (filters.hasProducts === "false") {
      filterStages.push({
        $match: { productCount: 0 },
      });
    }

    filterStages.push(
      { $sort: { createdAt: -1 } },
      {
        $lookup: {
          from: "vendors",
          localField: "ownerId",
          foreignField: "_id",
          as: "owner",
          pipeline: [
            {
              $project: {
                _id: 1,
                fullname: 1,
                email: 1,
                phone: 1,
                profilePicture: 1,
                role: 1,
                deactivated: 1,
              },
            },
          ],
        },
      },
      {
        $unwind: {
          path: "$owner",
          preserveNullAndEmptyArrays: true,
        },
      },
    );

    // Setup options object as in the referenced context
    const aggOptions = {
      page: page,
      limit: limit,
    };

    const aggregation = Business.aggregate(filterStages);

    const paginatedResults = await Business.aggregatePaginate<IBusiness>(
      aggregation,
      aggOptions,
    );

    return paginatedResults;
  }

  async listBusinessesMinified(
    filters: { search?: string } = {},
  ): Promise<Pick<IBusiness, "_id" | "name">[]> {
    const searchFilter = buildSearchFilter(filters, ["name"]);
    const query = searchFilter
      ? { $and: [searchFilter, { "verification.kycStatus": "verified" }] }
      : { "verification.kycStatus": "verified" };

    const businesses = await Business.find(query)
      .select({ _id: 1, name: 1 })
      .sort({ name: 1 })
      .lean();

    return businesses as Pick<IBusiness, "_id" | "name">[];
  }

  /**
   * Verify a business (approve KYC).
   * @param businessId - Business ID to verify.
   */
  async verifyBusiness(businessId: string | ObjectId): Promise<IBusiness> {
    const business = await Business.findById(businessId);
    if (!business) {
      throw new CustomError("Business not found", 404);
    }

    const REQUIRED_VERIFICATION_STEPS = [
      "business-information",
      "kyc-upload",
    ] as const;

    const completedSteps =
      business.verification?.verificationStepsCompleted ?? [];

    const missingSteps = REQUIRED_VERIFICATION_STEPS.filter(
      (step) => !completedSteps.includes(step),
    );

    if (missingSteps.length > 0) {
      throw new CustomError(
        `Business cannot be verified until ${missingSteps.join(" and ")} step(s) are completed`,
        400,
      );
    }

    business.verification.kycStatus = "verified";
    business.verification.isFullyVerified = true;
    business.verification.approvedAt = new Date();
    business.verification.lastUpdated = new Date();

    await business.save();

    if (business.ownerId) {
      const vendor = await Vendor.findById(business.ownerId).select(
        "fullname email",
      );

      const vendorName = getFirstNameForEmail(vendor?.fullname);
      const dashboardBaseUrl = normalizeBaseUrl(ENV.BUSINESS_DASHBOARD_URL);
      const loginLink = dashboardBaseUrl ? `${dashboardBaseUrl}/login` : "";

      if (vendor?.email) {
        emailEmitter.emit(EmailEvents.SEND_DYNAMIC_EMAIL, {
          to: vendor.email,
          subject: "Your Quickli Vendor Verification is Complete",
          template: "vendor_verification_approved",
          context: {
            vendorName,
            businessName: business.name,
            loginLink,
          },
        });
      }
    }

    return business;
  }

  /**
   * Reject a business (reject KYC).
   * @param businessId - Business ID to reject.
   * @param reason (optional) - Reason for rejection.
   */
  async rejectBusiness(
    businessId: string | ObjectId,
    reason?: string,
  ): Promise<IBusiness> {
    const business = await Business.findById(businessId);
    if (!business) {
      throw new CustomError("Business not found", 404);
    }

    business.verification.kycStatus = "rejected";
    business.verification.isFullyVerified = false;
    business.verification.lastUpdated = new Date();

    if (reason) {
      business.verification.rejectionReason = reason; // Optionally set rejection reason
    }

    await business.save();

    if (business.ownerId) {
      const vendor = await Vendor.findById(business.ownerId).select(
        "fullname email",
      );
      const vendorName = getFirstNameForEmail(vendor?.fullname);

      if (vendor?.email) {
        emailEmitter.emit(EmailEvents.SEND_DYNAMIC_EMAIL, {
          to: vendor.email,
          subject: "Vendor Verification Update (Action Needed)",
          template: "vendor_verification_rejected",
          context: {
            vendorName,
            businessName: business.name,
          },
        });
      }
    }
    return business;
  }

  async approveManyBusinesses(businessIds: (string | ObjectId)[]) {
    if (!Array.isArray(businessIds) || businessIds.length === 0) {
      throw new CustomError("businessIds must be a non-empty array", 400);
    }

    const approved: IBusiness[] = [];
    for (const businessId of businessIds) {
      const business = await this.verifyBusiness(businessId);
      approved.push(business);
      await this.delayForEmailRateLimit();
    }
    return approved;
  }

  async rejectManyBusinesses(
    businessIds: (string | ObjectId)[],
    // reason?: string,
  ) {
    if (!Array.isArray(businessIds) || businessIds.length === 0) {
      throw new CustomError("businessIds must be a non-empty array", 400);
    }

    const rejected: IBusiness[] = [];
    for (const businessId of businessIds) {
      const business = await this.rejectBusiness(businessId);
      rejected.push(business);
      await this.delayForEmailRateLimit();
    }
    return rejected;
  }

  async getAdminBusinessById(businessId: string) {
    if (!Types.ObjectId.isValid(businessId)) {
      throw new CustomError("Invalid businessId", 400);
    }

    const businessObjectId = new Types.ObjectId(businessId);
    const business = await Business.findById(businessId).populate("owner");
    if (!business) return null;

    // Fetch outlets to get their IDs for transaction lookup (rewards are recorded per outlet)
    const outlets = await Outlet.find({ businessId: businessObjectId })
      .select("_id")
      .lean();
    const outletIds = outlets.map((o) => o._id);

    const [totalReferrals, rewardsAgg] = await Promise.all([
      Referral.countDocuments({ userId: businessObjectId, userType: "vendor" }),
      VendorTransaction.aggregate([
        {
          $match: {
            ownerId: { $in: outletIds },
            userTransactionType: "referral",
            status: "successful",
          },
        },
        { $group: { _id: null, total: { $sum: "$amount" } } },
      ]),
    ]);

    const totalRewards = rewardsAgg[0]?.total || 0;

    return {
      ...business.toJSON(),
      totalReferrals,
      totalRewards,
    };
  }

  async getBusinessReferrals(
    businessId: string,
    options: { page?: number; limit?: number } = {},
  ) {
    if (!Types.ObjectId.isValid(businessId)) {
      throw new CustomError("Invalid businessId", 400);
    }

    const page = options.page || 1;
    const limit = options.limit || 5;
    const businessObjectId = new Types.ObjectId(businessId);

    return cacheManager.wrap(
      `admin:business:referrals:${businessId}:p${page}:l${limit}`,
      async () => {
        const aggregation = Referral.aggregate([
          { $match: { userId: businessObjectId, userType: "vendor" } },
          { $sort: { createdAt: -1 } },
          {
            $lookup: {
              from: "users",
              localField: "referreeId",
              foreignField: "_id",
              as: "userRef",
            },
          },
          {
            $lookup: {
              from: "businesses",
              localField: "referreeId",
              foreignField: "_id",
              as: "bizRef",
            },
          },
          {
            $project: {
              _id: 1,
              fullname: {
                $ifNull: [
                  { $arrayElemAt: ["$userRef.fullname", 0] },
                  { $arrayElemAt: ["$bizRef.name", 0] },
                  "Unknown",
                ],
              },
              status: 1,
              earnings: 1,
              createdAt: 1,
            },
          },
        ]);

        return Referral.aggregatePaginate(aggregation, { page, limit });
      },
      300,
    );
  }

  async getBusinessRewardHistory(
    businessId: string,
    options: { page?: number; limit?: number } = {},
  ) {
    if (!Types.ObjectId.isValid(businessId)) {
      throw new CustomError("Invalid businessId", 400);
    }

    const page = options.page || 1;
    const limit = options.limit || 5;
    const businessObjectId = new Types.ObjectId(businessId);

    return cacheManager.wrap(
      `admin:business:rewards:${businessId}:p${page}:l${limit}`,
      async () => {
        const outlets = await Outlet.find({ businessId: businessObjectId })
          .select("_id")
          .lean();
        const outletIds = outlets.map((o) => o._id);

        const query = VendorTransaction.find({
          ownerId: { $in: outletIds },
          userTransactionType: "referral",
          status: "successful",
        })
          .select("userTransactionType amount createdAt status")
          .sort({ createdAt: -1 });

        return VendorTransaction.paginate(query, { page, limit });
      },
      300,
    );
  }

  async getBusinessBadgeProgress(businessId: string) {
    if (!Types.ObjectId.isValid(businessId)) {
      throw new CustomError("Invalid businessId", 400);
    }

    return cacheManager.wrap(
      `admin:business:badge-progress:${businessId}`,
      async () => {
        const business = await Business.findById(businessId).lean();
        if (!business) throw new CustomError("Business not found", 404);

        const { levelConfig = DEFAULT_SETTINGS.levelConfig } =
          await SettingsService.getSettingsCached();
        const config = levelConfig!;
        const points = business.points ?? 0;

        const steps = Object.entries(config)
          .sort(([, a], [, b]) => (a as number) - (b as number))
          .map(([name, threshold]) => ({
            name,
            threshold: threshold as number,
            isAchieved: points >= (threshold as number),
          }));

        const next = steps.find((s) => !s.isAchieved);
        const current = steps[steps.indexOf(next!) - 1] || steps[0];

        return {
          level: business.level,
          points,
          nextLevel: next?.name || null,
          pointsToNext: next ? Math.max(0, next.threshold - points) : 0,
          progressPercentage: next
            ? Math.round(
                Math.min(
                  100,
                  Math.max(
                    0,
                    ((points - current.threshold) /
                      (next.threshold - current.threshold)) *
                      100,
                  ),
                ),
              )
            : 100,
          steps,
        };
      },
      300,
    );
  }

  async getBusinessReferralData(businessId: string) {
    const [referralsTable, rewardHistory, badgeProgress] = await Promise.all([
      this.getBusinessReferrals(businessId),
      this.getBusinessRewardHistory(businessId),
      this.getBusinessBadgeProgress(businessId),
    ]);

    return {
      referralsTable: (referralsTable as any).docs,
      rewardHistory: (rewardHistory as any).docs,
      badgeProgress,
    };
  }

  async updateBusiness(data: UpdateBusinessDataDTO, businessId: string) {
    if (!Types.ObjectId.isValid(businessId)) {
      throw new CustomError("Invalid businessId", 400);
    }

    const business = await Business.findById(businessId);
    if (!business) {
      throw new CustomError("Business not found", 404);
    }

    const update: Record<string, any> = sanitizeForm({
      name: data.name,
      email: data.email,
      phone: data.phone,
      category: data.category,
      description: data.description,
      businessType: data.businessType,
      businessCategory: data.businessCategory,
      logoUrl: data.logoUrl,
      businessEntityType: data.businessEntityType,
      country: data.country,
    });

    const setNested = (prefix: string, value: Record<string, any>) => {
      for (const [key, val] of Object.entries(value)) {
        update[`${prefix}.${key}`] = val;
      }
    };

    if (data.location) {
      const locationUpdate = sanitizeForm(data.location);
      if (Object.keys(locationUpdate).length > 0) {
        setNested("location", locationUpdate);
      }
    }

    if (Object.keys(update).length > 0) {
      await Business.findByIdAndUpdate(
        businessId,
        { $set: update },
        { new: true },
      );
    }

    return this.getAdminBusinessById(businessId);
  }

  async updateBusinessCommission(
    data: UpdateBusinessCommissionDataDTO,
    businessId: string,
  ) {
    if (!Types.ObjectId.isValid(businessId)) {
      throw new CustomError("Invalid businessId", 400);
    }

    const business = await Business.findById(businessId);
    if (!business) {
      throw new CustomError("Business not found", 404);
    }

    const commissionUpdate = sanitizeForm(data.commission || {});
    if (Object.keys(commissionUpdate).length > 0) {
      const update: Record<string, any> = {};
      for (const [key, val] of Object.entries(commissionUpdate)) {
        update[`commission.${key}`] = val;
      }

      await Business.findByIdAndUpdate(
        businessId,
        { $set: update },
        { new: true },
      );
    }

    return this.getAdminBusinessById(businessId);
  }

  private async delayForEmailRateLimit() {
    if (ENV.NODE_ENV === "development") {
      return;
    }
    return new Promise((resolve) =>
      setTimeout(resolve, this.emailRateLimitDelayMs),
    );
  }

  async getAllOutlets(
    filters: {
      status?: string;
      online?: string;
      search?: string;
    } = {},
    options: { page?: number; limit?: number } = {},
  ) {
    const match: any = {};

    if (filters.status) {
      match.status = filters.status;
    }

    if (filters.online !== undefined) {
      match.online = filters.online === "true";
    }

    const searchFilter = buildSearchFilter(filters, [
      "name",
      "email",
      "phone",
      "location.address",
      "location.city",
      "location.state",
    ]);

    const filterStages: any[] = [{ $match: match }];

    if (searchFilter) {
      filterStages.push({ $match: searchFilter });
    }

    filterStages.push(
      { $sort: { createdAt: -1 } },
      {
        $lookup: {
          from: "businesses",
          localField: "businessId",
          foreignField: "_id",
          as: "business",
        },
      },
      {
        $unwind: {
          path: "$business",
          preserveNullAndEmptyArrays: false,
        },
      },
      {
        $match: {
          "business.verification.isFullyVerified": true,
        },
      },
      {
        $project: {
          _id: 1,
          name: 1, // Outlet Name
          status: 1,
          online: 1,
          location: 1,
          createdAt: 1,
          businessName: "$business.name",
          businessType: "$business.businessType",
          businessCategory: "$business.businessCategory",
          businessId: "$business._id",
        },
      },
    );

    const limit = options.limit && options.limit > 0 ? options.limit : 20;
    const page = options.page && options.page > 0 ? options.page : 1;

    const aggregation = Outlet.aggregate(filterStages);

    const paginatedResults = await Outlet.aggregatePaginate<IOutlet>(
      aggregation,
      {
        page,
        limit,
      },
    );

    return paginatedResults;
  }

  async getOutletDetailsById(outletId: string) {
    if (!Types.ObjectId.isValid(outletId)) {
      throw new CustomError("Invalid outletId", 400);
    }

    const outletObjectId = new Types.ObjectId(outletId);

    const [outlet, earningsAgg] = await Promise.all([
      Outlet.findById(outletId).populate("businessId").lean({ virtuals: true }),

      // Single $facet aggregation to get lifetime earnings + last payout
      VendorTransaction.aggregate([
        { $match: { ownerId: outletObjectId, status: "successful" } },
        {
          $facet: {
            lifetimeEarnings: [
              {
                $match: {
                  transactionType: "credit",
                  userTransactionType: "order_payment",
                },
              },
              { $group: { _id: null, total: { $sum: "$amount" } } },
            ],
            lastPayout: [
              {
                $match: {
                  transactionType: "debit",
                  userTransactionType: "withdrawal",
                },
              },
              { $sort: { createdAt: -1 } },
              { $limit: 1 },
              { $project: { _id: 0, amount: 1, createdAt: 1 } },
            ],
          },
        },
      ]),
    ]);

    if (!outlet) {
      throw new CustomError("Outlet not found", 404);
    }

    const facet = earningsAgg[0] || {};

    return {
      ...outlet,
      earningsSummary: {
        lifetimeEarnings: facet.lifetimeEarnings?.[0]?.total ?? 0,
        lastPayout: facet.lastPayout?.[0] ?? null,
        currentBalance: outlet.wallet?.balance ?? 0,
      },
    };
  }

  async updateOutlet(data: UpdateOutletDataDTO, outletId: string) {
    if (!Types.ObjectId.isValid(outletId)) {
      throw new CustomError("Invalid outletId", 400);
    }

    const outlet = await Outlet.findById(outletId);
    if (!outlet) {
      throw new CustomError("Outlet not found", 404);
    }

    const update: Record<string, any> = sanitizeForm({
      name: data.name,
      phone: data.phone,
      email: data.email,
      image: data.image,
      status: data.status,
      online: data.online,
      openingHours: data.openingHours,
      visible: data.visible,
      isHq: data.isHq,
    });

    const setNested = (prefix: string, value: Record<string, any>) => {
      for (const [key, val] of Object.entries(value)) {
        update[`${prefix}.${key}`] = val;
      }
    };

    if (data.location) {
      const locationUpdate = sanitizeForm(data.location);
      if (Object.keys(locationUpdate).length > 0) {
        setNested("location", locationUpdate);
      }
    }

    if (Object.keys(update).length > 0) {
      await Outlet.findByIdAndUpdate(outletId, { $set: update }, { new: true });
    }

    return this.getOutletDetailsById(outletId);
  }
}

const AdminBusinessService = new AdminBusinessServiceImpl();
export default AdminBusinessService;
