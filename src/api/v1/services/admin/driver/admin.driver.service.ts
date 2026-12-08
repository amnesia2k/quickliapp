import { AggregatePaginateResult, PipelineStage, Types } from "mongoose";
import Order from "../../../models/Order.model";
import DriverTransaction from "@/api/v1/models/DriverTransaction.model";
import Delivery from "@/api/v1/models/Delivery.model";
import RiderRating from "@/api/v1/models/RiderRating.model";
import {
  CustomError,
  getFirstNameForEmail,
  sanitizeForm,
} from "../../../utils";
import { IDriverService } from "../../drivers/drivers.service";
import Driver, { Vehicle, IDriver } from "@/api/v1/models/Driver.model";
import { buildSearchFilter } from "../../../utils/search/search.filter.util";
import emailEmitter, { EmailEvents } from "../../../events/email/email.event";
import ENV from "@/api/v1/constants/env.constant";
import { DriverLocation } from "@/api/v1/models/DriverLocation.model";
import VehicleModel from "@/api/v1/models/Vehicle.model";
import Referral from "@/api/v1/models/Referral.model";
import SettingsService from "../../settings/settings.service";
import cacheManager from "../../cache/cache.manager";
import { DEFAULT_SETTINGS } from "../../settings/settings.defaults";
import moment from "moment";

const ACTIVE_ORDER_STATUSES = [
  "rider:accepted",
  "rider:at-vendor",
  "rider:picked-up-order",
  "rider:arrived",
];

type UpdateDriverDataDTO = {
  fullname?: string;
  phone?: string;
  email?: string;
  driverType?: "walker" | "rider";
  nipostPermitUrl?: string;

  vehicle?: {
    color?: string;
    vehicleModel?: string;
    plateNumber?: string;
    vehicleType?: "truck" | "car" | "tricycle" | "bicycle" | "motorcycle";
    vehiclePicture?: string;
    license?: string;
  };
};

class AdminDriversServiceImpl extends IDriverService {
  private readonly emailRateLimitDelayMs = 2000;

  async getDriversByStatus(params: {
    status?: string;
    page?: number;
    limit?: number;
    search?: string;
    location?: string;
    dateJoined?: string;
  }): Promise<AggregatePaginateResult<any>> {
    const {
      page = 1,
      limit = 10,
      search,
      status,
      location,
      dateJoined,
    } = params;

    const pipeline: PipelineStage[] = [];

    // Only apply status filter when explicitly provided
    if (status === "requested") {
      // this one returns all requested accounts that kyc is anything but verified or rejected
      pipeline.push({
        $match: {
          kycStatus: { $in: ["requested"] },
          isFullyVerified: { $ne: true },
        },
      });
    }

    if (status === "pending") {
      // this one returns all pending accounts that kyc is in pending or requested
      pipeline.push({
        $match: {
          kycStatus: { $in: ["unverified", "pending"] },
          isFullyVerified: { $ne: true },
        },
      });
    }

    if (status === "review") {
      // this one returns all accounts that kyc is verified but needs admin approval
      pipeline.push({
        $match: {
          kycStatus: { $in: ["review", "verified"] },
          isFullyVerified: { $ne: true },
        },
      });
    }

    if (status === "verified") {
      // this one returns all accounts that kyc is verified and account is approved by admin
      pipeline.push({
        $match: {
          kycStatus: "verified",
          isFullyVerified: true,
        },
      });
    }

    if (status === "rejected") {
      // this one returns all accounts that kyc is rejected
      pipeline.push({
        $match: {
          kycStatus: "rejected",
          isFullyVerified: { $ne: true },
        },
      });
    }

    // Custom strict date filter via bounds
    if (dateJoined) {
      const date = moment(dateJoined);
      const startOfDay = date.startOf("day").toDate();
      const endOfDay = moment(dateJoined).endOf("day").toDate();
      pipeline.push({
        $match: { createdAt: { $gte: startOfDay, $lte: endOfDay } },
      });
    }

    // Custom Location Check
    if (location) {
      const locationRegex = new RegExp(location, "i");
      pipeline.push({
        $match: {
          $or: [
            { "location.city": { $regex: locationRegex } },
            { "location.state": { $regex: locationRegex } },
            { "location.country": { $regex: locationRegex } },
            { "location.address": { $regex: locationRegex } },
          ],
        },
      });
    }

    const searchFilter = buildSearchFilter({ search }, [
      "fullname",
      "email",
      "phone",
    ]);

    if (searchFilter) {
      pipeline.push({ $match: searchFilter });
    }

    pipeline.push(
      {
        $lookup: {
          from: "vehicles",
          let: { driverId: "$_id" },
          pipeline: [
            {
              $match: {
                $expr: { $eq: ["$driverId", "$$driverId"] },
              },
            },
            { $sort: { primary: -1, createdAt: -1, _id: -1 } },
            {
              $project: {
                vehicleType: 1,
                vehicleModel: 1,
                color: 1,
                plateNumber: 1,
                license: 1,
                vehiclePicture: 1,
              },
            },
            { $limit: 1 },
          ],
          as: "currentVehicle",
        },
      },
      {
        $addFields: {
          currentVehicle: { $arrayElemAt: ["$currentVehicle", 0] },
        },
      },
      {
        $lookup: {
          from: "referrals",
          let: { driverId: "$_id" },
          pipeline: [
            {
              $match: {
                $expr: {
                  $and: [
                    { $eq: ["$userId", "$$driverId"] },
                    { $eq: ["$userType", "driver"] },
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
          fullname: 1,
          driverType: 1,
          createdAt: 1,
          kycStatus: 1,
          isFullyVerified: 1,
          deactivated: 1,
          referrals: 1,
          vehicleType: {
            $cond: [
              { $eq: ["$driverType", "walker"] },
              "N/A",
              {
                $ifNull: [
                  "$currentVehicle.vehicleType",
                  { $ifNull: ["$vehicleType", "N/A"] },
                ],
              },
            ],
          },
        },
      },
      { $sort: { createdAt: -1, _id: -1 } },
    );

    const aggregation = Driver.aggregate(pipeline as PipelineStage[]);
    const options = { page, limit };

    const result = await (Driver as any).aggregatePaginate(
      aggregation,
      options,
    );

    result.docs = result.docs.map((doc: any) => doc);

    return result;
  }

  async getAdminDriverById(driverId: string) {
    const driver = await Driver.findById(driverId)
      .populate("currentVehicle")
      .select("-password -tokens")
      .lean();

    if (!driver) throw new CustomError("Driver not found", 404);

    const v = driver.currentVehicle as Vehicle;

    // --- Base vehicle info
    const vehicle = v
      ? {
          type: v.vehicleType ?? null,
          model: v.vehicleModel ?? null,
          picture: v.vehiclePicture ?? null,
          license: v.license ?? null,
          color: v.color ?? null,
          plateNumber: v.plateNumber ?? null,
        }
      : {
          type: null,
          model: null,
          picture: null,
          license: null,
        };

    const baseProfile: any = {
      _id: driver._id?.toString?.(),
      name: driver.fullname ?? "",
      role: driver.driverType,
      profilePicture: driver.profilePicture ?? null,
      phone: driver.phone,
      email: driver.email,
      vehicle,
      nipostPermitUrl: driver.nipostPermitUrl ?? null,
      status: driver.kycStatus,
      kycStatus: driver.kycStatus,
      isFullyVerified: driver.isFullyVerified,
      bvn: driver.identityVerification?.bvn ?? null,
      license: v?.license ?? null,
      plateNumber: v?.plateNumber ?? null,
      deactivated: driver.deactivated,
      registrationDate: driver.createdAt,
    };

    if (driver.kycStatus !== "verified") return baseProfile;

    const driverObjectId = new Types.ObjectId(driverId);

    const [
      activeOrder,
      tripsAgg,
      ratingsAgg,
      earningsAgg,
      driverLocation,
      totalReferrals,
    ] = await Promise.all([
      Order.findOne({
        status: { $in: ACTIVE_ORDER_STATUSES },
        isDeleted: false,
        $or: [
          { driverId: driverObjectId },
          { assignedDriverId: driverObjectId },
          { courierId: driverObjectId },
          { "delivery.driverId": driverObjectId },
        ],
      })
        .sort({ updatedAt: -1 })
        .populate("businessId", "name")
        .lean<any>(),
      Delivery.aggregate([
        {
          $match: {
            driverId: driverObjectId,
            $or: [{ parcelDelivered: true }, { completed: true }],
          },
        },
        { $group: { _id: null, count: { $sum: 1 } } },
      ]),
      RiderRating.aggregate([
        { $match: { riderId: driverObjectId } },
        {
          $group: {
            _id: null,
            avg: { $avg: "$rating" },
            total: { $sum: 1 },
          },
        },
        {
          $project: {
            _id: 0,
            averageRating: {
              $cond: [{ $gt: ["$total", 0] }, { $round: ["$avg", 1] }, null],
            },
            total: 1,
          },
        },
      ]),
      DriverTransaction.aggregate([
        {
          $match: {
            driverId: driverObjectId,
            status: "successful",
          },
        },
        {
          $facet: {
            lifetime: [
              {
                $match: {
                  transactionType: "credit",
                  driverTransactionType: {
                    $in: ["delivery_payment", "refund"],
                  },
                },
              },
              { $group: { _id: null, sum: { $sum: "$amount" } } },
            ],
            lastPayout: [
              {
                $match: {
                  transactionType: "debit",
                  driverTransactionType: "withdrawal",
                },
              },
              { $sort: { createdAt: -1 } },
              { $limit: 1 },
              { $project: { _id: 0, amount: "$amount" } },
            ],
            referralRewards: [
              {
                $match: {
                  driverTransactionType: "referral",
                },
              },
              { $group: { _id: null, sum: { $sum: "$amount" } } },
            ],
          },
        },
      ]),
      DriverLocation.aggregate([
        {
          $match: {
            driverId: driverObjectId,
          },
        },
        {
          $project: {
            _id: 0,
            address: 1,
            city: 1,
            country: 1,
            location: 1,
            state: 1,
          },
        },
        { $limit: 1 },
      ]),
      Referral.countDocuments({ userId: driverObjectId, userType: "driver" }),
    ]);

    let currentDeliveryTrip: any = { status: "available" };

    if (activeOrder) {
      const business = activeOrder.businessId as any;
      currentDeliveryTrip = {
        orderId: activeOrder.orderId ?? activeOrder._id?.toString?.(),
        vendor: business?.name ?? null,
        pickup: activeOrder.pickup ?? null,
        dropoff: activeOrder.dropoff ?? null,
        timeAccepted: activeOrder.updatedAt ?? activeOrder.createdAt,
        eta: "9 mins",
      };
    }

    const tripsCompleted = tripsAgg?.[0]?.count ?? 0;
    const averageRating = ratingsAgg?.[0]?.averageRating ?? null;
    const lifetimeEarnings = earningsAgg?.[0]?.lifetime?.[0]?.sum ?? 0;
    const lastPayout = earningsAgg?.[0]?.lastPayout?.[0]?.amount ?? 0;
    const totalRewards = earningsAgg?.[0]?.referralRewards?.[0]?.sum ?? 0;
    const currentBalance = driver.wallet?.balance ?? 0;

    // --- Verified profile with performance & earnings
    return {
      ...baseProfile,
      currentDeliveryTrip,
      earningsSummary: {
        lifetimeEarnings,
        lastPayout,
        currentBalance,
      },
      performance: {
        tripsCompleted,
        averageRating,
        customerComplaints: null,
        availabilityStatus: driver.deactivated ? "Suspended" : "Available",
        currentLocation: driverLocation?.[0] ?? null,
      },
      totalReferrals,
      totalRewards,
      points: driver.points,
      level: driver.level,
    };
  }

  async getDriverReferrals(
    driverId: string,
    options: { page?: number; limit?: number } = {},
  ) {
    if (!Types.ObjectId.isValid(driverId)) {
      throw new CustomError("Invalid driverId", 400);
    }

    const page = options.page || 1;
    const limit = options.limit || 5;
    const driverObjectId = new Types.ObjectId(driverId);

    return cacheManager.wrap(
      `admin:driver:referrals:${driverId}:p${page}:l${limit}`,
      async () => {
        const aggregation = Referral.aggregate([
          { $match: { userId: driverObjectId, userType: "driver" } },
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
              from: "drivers",
              localField: "referreeId",
              foreignField: "_id",
              as: "driverRef",
            },
          },
          {
            $project: {
              _id: 1,
              fullname: {
                $ifNull: [
                  { $arrayElemAt: ["$userRef.fullname", 0] },
                  { $arrayElemAt: ["$driverRef.fullname", 0] },
                  "Unknown",
                ],
              },
              status: 1,
              earnings: 1,
              createdAt: 1,
            },
          },
        ]);

        return (Referral as any).aggregatePaginate(aggregation, {
          page,
          limit,
        });
      },
      300,
    );
  }

  async getDriverRewardHistory(
    driverId: string,
    options: { page?: number; limit?: number } = {},
  ) {
    if (!Types.ObjectId.isValid(driverId)) {
      throw new CustomError("Invalid driverId", 400);
    }

    const page = options.page || 1;
    const limit = options.limit || 5;
    const driverObjectId = new Types.ObjectId(driverId);

    return cacheManager.wrap(
      `admin:driver:rewards:${driverId}:p${page}:l${limit}`,
      async () => {
        const query = DriverTransaction.find({
          driverId: driverObjectId,
          driverTransactionType: "referral",
          status: "successful",
        })
          .select("driverTransactionType amount createdAt status")
          .sort({ createdAt: -1 });

        return (DriverTransaction as any).paginate(query, { page, limit });
      },
      300,
    );
  }

  async getDriverBadgeProgress(driverId: string) {
    if (!Types.ObjectId.isValid(driverId)) {
      throw new CustomError("Invalid driverId", 400);
    }

    return cacheManager.wrap(
      `admin:driver:badge-progress:${driverId}`,
      async () => {
        const driver = await Driver.findById(driverId).lean();
        if (!driver) throw new CustomError("Driver not found", 404);

        const { levelConfig = DEFAULT_SETTINGS.levelConfig } =
          await SettingsService.getSettingsCached();
        const config = levelConfig!;
        const points = driver.points ?? 0;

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
          level: driver.level,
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

  async getDriverReferralData(driverId: string) {
    const [referralsTable, rewardHistory, badgeProgress] = await Promise.all([
      this.getDriverReferrals(driverId),
      this.getDriverRewardHistory(driverId),
      this.getDriverBadgeProgress(driverId),
    ]);

    return {
      referralsTable: (referralsTable as any).docs,
      rewardHistory: (rewardHistory as any).docs,
      badgeProgress,
    };
  }

  async approveDriver(driverId: string) {
    const driver = await this.model.findById(driverId);

    if (!driver) {
      throw new CustomError("Driver not found", 404);
    }

    if (driver.kycStatus !== "verified") {
      throw new CustomError("Driver KYC is not verified", 400);
    }

    if (driver.isFullyVerified) {
      throw new CustomError("Driver is already verified", 400);
    }

    driver.isFullyVerified = true;
    await driver.save();

    if (driver.email) {
      const driverName = getFirstNameForEmail(driver.fullname, driver.email);
      emailEmitter.emit(EmailEvents.SEND_DYNAMIC_EMAIL, {
        to: driver.email,
        subject: "Your Quickli Driver Verification is Complete",
        template: "driver_verification_approved",
        context: { driverName },
      });
    }

    return driver.toJSON();
  }

  async approveManyDrivers(driverIds: string[]) {
    if (!Array.isArray(driverIds) || driverIds.length === 0) {
      throw new CustomError("driverIds must be a non-empty array", 400);
    }

    const approved: IDriver[] = [];
    for (const driverId of driverIds) {
      const driver = await this.approveDriver(driverId);
      approved.push(driver);
      await this.delayForEmailRateLimit();
    }

    return approved;
  }

  async rejectDriver(driverId: string) {
    const driver = await this.model.findById(driverId);

    if (!driver) {
      throw new CustomError("Driver not found", 404);
    }

    if (driver.kycStatus === "verified") {
      throw new CustomError("Verified drivers cannot be rejected", 400);
    }

    if (driver.kycStatus === "rejected") {
      return driver.toJSON();
    }

    driver.kycStatus = "rejected";
    await driver.save();

    if (driver.email) {
      const driverName = getFirstNameForEmail(driver.fullname, driver.email);
      emailEmitter.emit(EmailEvents.SEND_DYNAMIC_EMAIL, {
        to: driver.email,
        subject: "Driver Verification Update",
        template: "driver_verification_rejected",
        context: { driverName },
      });
    }

    return driver.toJSON();
  }

  async toggleSuspendDriver(driverId: string, state?: boolean) {
    const driver = await this.model.findById(driverId);

    if (!driver) {
      throw new CustomError("Driver not found", 404);
    }

    const nextState = typeof state === "boolean" ? state : !driver.deactivated;

    driver.deactivated = nextState;
    await driver.save();

    return driver.toJSON();
  }

  private async delayForEmailRateLimit() {
    if (ENV.NODE_ENV === "development") {
      return;
    }
    return new Promise((resolve) =>
      setTimeout(resolve, this.emailRateLimitDelayMs),
    );
  }

  async getNearbyDrivers(params: {
    lat: number;
    lng: number;
    radiusInKm?: number;
    limit?: number;
    page?: number;
    sort?: string;
    search?: string;
  }) {
    const {
      lat,
      lng,
      radiusInKm = 10,
      limit = 20,
      page = 1,
      // sort = "asc", // Sort logic if needed, usually by distance (default)
      search,
    } = params;
    const maxDistance = radiusInKm * 1000;

    const pipeline: PipelineStage[] = [];

    // 1. GeoNear must be first
    pipeline.push({
      $geoNear: {
        near: {
          type: "Point",
          coordinates: [lng, lat],
        },
        distanceField: "distance",
        maxDistance,
        key: "location",
        spherical: true,
        distanceMultiplier: 1.91,
      },
    });

    // 2. Lookup Driver details
    pipeline.push({
      $lookup: {
        from: "drivers",
        localField: "driverId",
        foreignField: "_id",
        as: "driver",
      },
    });
    pipeline.push({ $unwind: "$driver" });

    // 3. Match relevant drivers (e.g., online, verified) - Optional but good for "nearby available"
    // The prompt just said "drivers close to a certain location", implied all?
    // "pass a certain location and riders should be returned"
    // I'll keep it broad but maybe filter deleted?
    pipeline.push({
      $match: {
        "driver.isDeleted": { $ne: true },
      },
    });

    // 4. Search Filter
    // Note: DriverLocation has limited fields. Search is on Driver keys.
    const searchFilter = buildSearchFilter({ search }, [
      "driver.fullname",
      "driver.email",
      "driver.phone",
      "address",
    ]);
    if (searchFilter) {
      pipeline.push({ $match: searchFilter });
    }

    // 5. Projection
    pipeline.push({
      $project: {
        _id: 1,
        driverId: 1,
        distance: { $divide: ["$distance", 1000] }, // Convert to KM
        location: 1,
        updatedAt: 1,
        address: 1,
        // Driver Details
        fullname: "$driver.fullname",
        email: "$driver.email",
        phone: "$driver.phone",
        profilePicture: "$driver.profilePicture",
        driverType: "$driver.driverType",
        online: "$driver.online",
        vehicleType: "$driver.vehicleType",
      },
    });

    // 6. Pagination
    const options = { page, limit };
    const aggregation = DriverLocation.aggregate(pipeline);

    // Casting to any to access aggregatePaginate on the model (it's a plugin)
    const result = await (DriverLocation as any).aggregatePaginate(
      aggregation,
      options,
    );
    return result;
  }

  async updateDriverData(data: UpdateDriverDataDTO, driverId: string) {
    if (!Types.ObjectId.isValid(driverId)) {
      throw new CustomError("Invalid driverId", 400);
    }

    const driver = await Driver.findById(driverId);
    if (!driver) {
      throw new CustomError("Driver not found", 404);
    }

    // ---- Driver update
    const driverUpdate = sanitizeForm({
      fullname: data.fullname,
      phone: data.phone,
      email: data.email,
      driverType: data.driverType,
      nipostPermitUrl: data.nipostPermitUrl,
    });

    if (Object.keys(driverUpdate).length > 0) {
      await Driver.findByIdAndUpdate(
        driverId,
        { $set: driverUpdate },
        { new: true },
      );
    }

    // ---- Vehicle update (separate collection)
    if (data.vehicle && driver.driverType === "rider") {
      const vehicleUpdate = sanitizeForm({
        vehicleModel: data.vehicle.vehicleModel,
        plateNumber: data.vehicle.plateNumber,
        color: data.vehicle.color,
        vehicleType: data.vehicle.vehicleType,
        license: data.vehicle.license,
        vehiclePicture: data.vehicle.vehiclePicture,
      });

      if (Object.keys(vehicleUpdate).length > 0) {
        await VehicleModel.findOneAndUpdate(
          { driverId },
          { $set: vehicleUpdate, $setOnInsert: { driverId } },
          { new: true, upsert: true },
        );
      }
    }

    return this.getAdminDriverById(driverId);
  }
}

const AdminDriverService = new AdminDriversServiceImpl();
export default AdminDriverService;
