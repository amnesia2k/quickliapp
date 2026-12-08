import Referral, { IReferral } from "@/api/v1/models/Referral.model";
import User, { IUser } from "@/api/v1/models/User.model";
import mongoose from "mongoose";
import { CustomError, getTimestamp } from "@/api/v1/utils";
import moment from "moment";
import SettingsService from "../../settings/settings.service";
import { ActivatedCoupon } from "@/api/v1/models/ActivatedCoupon.model";
import logger from "@/api/v1/utils/logger/logger.util";
import Business, { IBusiness } from "@/api/v1/models/Business.model";
import Driver, { IDriver } from "@/api/v1/models/Driver.model";
import {
  IPromotionConfig,
  IPromotionEntityConfig,
  IPointConfig,
  IPointCategory,
} from "@/api/v1/models/Settings.model";
import { Points, PointsStatus } from "@/api/v1/models/Points.model";
import { ActivityLog } from "@/api/v1/models/ActivityLog.model";
import { isDev } from "@/api/v1/constants";
import PlatformTransaction, {
  PlatformTransactionType,
} from "@/api/v1/models/PlatformTransactions.model";

export type EntityType = IUser | IDriver | IBusiness;

export abstract class BasePromotionsService {
  /** e.g. "user", "driver", "vendor" — the type of entity that is the referree */
  abstract referreeType: string;

  /** Which referrer types this service supports, e.g. ["user", "vendor"] */
  abstract allowedReferrerTypes: string[];

  promotionMap: Record<string, string> = {
    user: "customers",
    vendor: "vendors",
    driver: "riders",
  };

  async getPromotionConfig() {
    const settings = await SettingsService.getSettingsCached();
    return settings.promotionConfig["default"];
  }

  /**
   * Called immediately after a wallet credit succeeds. Records (or upserts) a
   * PlatformTransaction debit so the platform ledger always reflects every
   * reward payout.
   *
   * - When `transactionId` is provided the call does a findOneAndUpdate upsert
   *   (same pattern as UserWalletService.initiateDebitTransaction) so that
   *   business.ts can later promote a "pending" record to "successful" once
   *   the outlet wallet is actually credited in releasePendingRewards().
   * - When `transactionId` is omitted a fresh document is created.
   *
   * @param transactionId         - ID of the source wallet transaction (UserTransaction / DriverTransaction / VendorTransaction)
   * @param transactionEntityType - Mongoose model name for that source transaction
   * @param amount                - Reward amount in the platform's base currency
   * @param status                - "pending" for deferred payouts (vendor first-order), "successful" for immediate
   * @param options               - Extra context: referral record, description override, meta bag
   */
  protected async postRewardPayout(
    amount: number,
    transaction: any,
    transactionEntityType:
      | "Transaction"
      | "DriverTransaction"
      | "VendorTransaction",
    meta: {
      description: string;
      referralId?: string | any;
      [key: string]: any;
    },
  ): Promise<void> {
    if (!transaction) return;

    const txType =
      transaction.userTransactionType || transaction.driverTransactionType;

    const alias: Record<string, PlatformTransactionType> = {
      referral: "referral_reward",
      loyaltypoint: "promotion_reward",
    };

    const type = alias[txType] || "referral_reward";

    const description = meta.description;
    const status = transaction.status || "successful";
    const transactionId = transaction._id;

    const finalMeta: Record<string, any> = { ...meta };
    delete finalMeta.description;

    await this.recordPlatformDebit(
      transactionId,
      transactionEntityType,
      type,
      amount,
      status,
      description,
      Object.keys(finalMeta).length ? finalMeta : undefined,
    );
  }

  /**
   * Low-level upsert for a PlatformTransaction debit record.
   * Prefer calling `postRewardPayout` instead of this directly.
   *
   * When `transactionId` is supplied the record is upserted (findOneAndUpdate)
   * so repeated calls (e.g. status promotion from pending → successful) are
   * idempotent. When omitted a new document is inserted.
   */
  protected async recordPlatformDebit(
    transactionId: any,
    transactionEntityType:
      | "Transaction"
      | "DriverTransaction"
      | "VendorTransaction",
    type: PlatformTransactionType,
    amount: number,
    status: "pending" | "successful",
    description: string,
    meta?: Record<string, any>,
  ): Promise<void> {
    try {
      const payload = {
        userTransactionType: type,
        transactionType: "debit" as const,
        amount,
        netAmount: amount,
        currency: "NGN",
        status,
        description,
        transactionEntityType,
        ...(meta ? { meta } : {}),
      };

      if (transactionId && transactionEntityType) {
        // Upsert: find by the source transaction reference and update/create
        await PlatformTransaction.findOneAndUpdate(
          { transactionId, transactionEntityType },
          { ...payload, transactionId },
          { upsert: true, new: true },
        );
      } else {
        await PlatformTransaction.create(payload);
      }
    } catch (err) {
      // Non-fatal: log but never block the primary reward flow
      logger.error("[PlatformTransaction] Failed to record debit", {
        type,
        amount,
        transactionId,
        meta,
        err,
      });
    }
  }

  async detectReferringEntity(referredByCode: string) {
    let userType = "user";
    let referrer: any = await User.findOne({ referralCode: referredByCode });

    if (!referrer) {
      referrer = await Business.findOne({ referralCode: referredByCode });
      userType = "vendor";
    }

    if (!referrer) {
      referrer = await Driver.findOne({ referralCode: referredByCode });
      userType = "driver";
    }

    if (!referrer) {
      throw new CustomError("Invalid Referral Code", 404);
    }

    if (!this.allowedReferrerTypes.includes(userType)) {
      throw new CustomError("This referral code is not supported!", 400);
    }

    return {
      referrer,
      userType,
    };
  }

  detectEntity(): any {
    if (this.referreeType === "vendor") return Business;
    if (this.referreeType === "driver") return Driver;
    return User;
  }

  /**
   * Get the config path for a given referrer type and referree type.
   * Override this in subclasses to customize config resolution.
   */
  getConfigPath(
    promotionConfig: IPromotionConfig,
    referrerEntity: string,
  ): IPromotionEntityConfig {
    // Default: use the referrerEntity directly
    return promotionConfig[referrerEntity];
  }

  async validateReferral(referredByCode: string) {
    const { referrer } = await this.detectReferringEntity(referredByCode);
    if (!referrer) throw new CustomError("Invalid Referral Code", 404);

    return true;
  }

  async setupReferral(referree: EntityType, referredByCode: string) {
    if (referree.referredByCode) return;
    referredByCode = referredByCode.trim().toLowerCase();

    const { referrer, userType: referrerType } =
      await this.detectReferringEntity(referredByCode);

    if (!referrer) throw new CustomError("Invalid Referral Code", 404);

    const code = referredByCode;

    const referrerEntity = this.promotionMap[referrerType] || "customers";

    referree.referredByCode = referredByCode;
    referree.referredAt = new Date();
    await referree.save();

    const promotionConfig = await this.getPromotionConfig();
    const configPath = this.getConfigPath(promotionConfig, referrerEntity);

    const referrerPassiveRewardConfig = configPath?.referrer?.passiveReward;
    const refereeRewardConfig = configPath?.referee?.reward;

    // Referee Standard Reward (e.g. ORDER_DISCOUNT for referred user)
    if (refereeRewardConfig?.enabled) {
      if (refereeRewardConfig.type === "ORDER_DISCOUNT") {
        await ActivatedCoupon.create({
          userId: referree._id,
          userType: this.referreeType,
          rewardType: "ORDER_DISCOUNT",
          value: `${refereeRewardConfig.amount}`,
          source: "REFERRAL",
          referrerId: referrer._id,
        });
      }
    }

    // Referrer Passive Reward Setup
    if (referrerPassiveRewardConfig?.enabled) {
      if (referrerPassiveRewardConfig.type === "CREDIT_WALLET") {
        const duration = referrerPassiveRewardConfig?.duration;
        const expiresAt = moment().add(duration, "days").toDate();

        await Referral.create({
          userId: referrer._id,
          userType: referrerType,
          referreeId: referree._id,
          referreeType: this.referreeType,
          status: refereeRewardConfig?.enabled ? "pending" : "active", // this stops the passive reward from being applied immediately
          earnings: 0,
          code,
          expiresAt,
        });
      }
    } else {
      // If no passive reward, create completed referral record
      await Referral.create({
        userId: referrer._id,
        userType: referrerType,
        referreeId: referree._id,
        referreeType: this.referreeType,
        status: "pending",
        earnings: 0,
        code,
        expiresAt: getTimestamp(),
      });
    }
  }

  async applyReferral(referree: EntityType, event: string) {
    if (!referree.referredByCode) return;
    if (referree.referralApplied) return; // create a new applyPassiveReferralReward

    const referral = await Referral.findOne({
      code: referree.referredByCode,
      referreeId: referree._id,
    });
    if (!referral) {
      logger.info("[referral]: not found!");
      return;
    }

    const { referrer, userType: referrerType } =
      await this.detectReferringEntity(referree.referredByCode);
    const referrerEntity = this.promotionMap[referrerType] || "customers";

    const promotionConfig = await this.getPromotionConfig();
    const configPath = this.getConfigPath(promotionConfig, referrerEntity);

    const referrerRewardConfig = configPath?.referrer?.reward;
    const referrerPassiveRewardConfig = configPath?.referrer?.passiveReward;

    // Instant/One-time reward
    if (
      referrerRewardConfig?.enabled &&
      referrerRewardConfig?.event === event
    ) {
      const isEligible = await this.checkEligibilityForReward(referree);
      if (isEligible) {
        if (referrerRewardConfig.type === "CREDIT_WALLET") {
          await this.creditReferrer(
            referrer,
            referrerType,
            referrerRewardConfig.amount,
            referral,
            "Referral Reward",
          );

          referree.referralApplied = true;
          await referree.save();

          await referral.updateOne({
            $set: {
              status: referrerPassiveRewardConfig?.enabled
                ? "active"
                : "completed",
            },
          });

          return;
        }
      }
    }
  }

  async applyPassiveReferralReward(
    referree: EntityType,
    event: string,
    metadata: { amount?: number; value?: number } = {},
  ) {
    if (!referree.referredByCode) return;

    const referral = await Referral.findOne({
      code: referree.referredByCode,
      referreeId: referree._id,
      status: "active",
      // status: {
      //   $in: ["active", "pending"],
      // },
    });

    if (!referral) return;

    // Move the expiry check to after the if (!referral) ...
    if (referral.expiresAt && new Date(referral.expiresAt) < new Date()) {
      await referral.updateOne({
        $set: {
          status: "expired",
        },
      });
      return;
    }

    const { referrer, userType: referrerType } =
      await this.detectReferringEntity(referree.referredByCode);
    const referrerEntity = this.promotionMap[referrerType] || "customers";

    const promotionConfig = await this.getPromotionConfig();
    const configPath = this.getConfigPath(promotionConfig, referrerEntity);
    const passiveConfig = configPath?.referrer?.passiveReward;
    // const rewardConfig = configPath?.referrer?.reward;
    // const isRewardConfigEnabled = rewardConfig?.enabled;

    // eligibity check one.
    // if (isRewardConfigEnabled) {
    //   if (!referree.referralApplied) {
    //     return false;
    //   }
    // }

    if (!passiveConfig?.enabled) return;
    if (passiveConfig.event !== event) return;

    // Check threshold if defined (e.g., minimum order amount ₦3,000)
    if (passiveConfig.threshold > 0) {
      const actualValue = metadata.amount || metadata.value || 0;
      if (actualValue < passiveConfig.threshold) return false;
    }

    if (referral.status === "pending") {
      await referral.updateOne({
        $set: {
          status: "active",
        },
      });
    }

    const isEligible = await this.checkEligibilityForPassiveReward(
      referree,
      referral,
    );

    if (isEligible) {
      if (passiveConfig.type === "CREDIT_WALLET") {
        await this.creditReferrer(
          referrer,
          referrerType,
          passiveConfig.amount,
          referral,
          "Passive Reward",
        );
      }
    }
  }

  async addPoint(
    user: EntityType,
    event: string,
    metadata: { amount?: number; value?: number } = {},
  ) {
    const promotionConfig = await this.getPromotionConfig();
    const entityKey = this.promotionMap[this.referreeType] || "customers";
    const entityConfig = promotionConfig[entityKey];

    if (!entityConfig || !entityConfig.points) return;

    // Filter configs by event
    const matchingConfigs = entityConfig.points.filter(
      (p) => p.events.includes(event) || p.events.includes("*"),
    );

    // Grouping logic: If multiple configs match the same event and have minValue,
    // we should only award the "best" one to avoid double-awarding (e.g. 4-star vs 5-star rating)
    // However, we still want to allow multiple rewards if they are different categories (e.g. per-delivery + milestone)

    // Step 1: Separate configs into those with minValue and those without
    const thresholdConfigs = matchingConfigs.filter(
      (c) => (c.minValue || 0) > 0,
    );
    const nonThresholdConfigs = matchingConfigs.filter(
      (c) => (c.minValue || 0) <= 0,
    );

    const configsToProcess: IPointConfig[] = [...nonThresholdConfigs];

    // Step 2: For threshold configs, find the best fit if they share the same event set
    if (thresholdConfigs.length > 0) {
      const actualValue = metadata.amount || metadata.value || 0;
      // Find the highest minValue that is <= actualValue
      const eligibleThresholds = thresholdConfigs.filter(
        (c) => actualValue >= (c.minValue || 0),
      );
      if (eligibleThresholds.length > 0) {
        eligibleThresholds.sort(
          (a, b) => (b.minValue || 0) - (a.minValue || 0),
        );
        configsToProcess.push(eligibleThresholds[0]);
      }
    }

    for (const config of configsToProcess) {
      const isEligible = await this.checkPointRequirements(
        user,
        config,
        metadata,
      );
      if (isEligible) {
        // Award points
        const newBalance = (user.points || 0) + config.value;

        await Points.create({
          title: config.title,
          category: config.category,
          point: config.value,
          pointBalance: newBalance,
          userId: user._id,
          userType: this.referreeType,
          status: PointsStatus.PENDING,
        });

        user.points = newBalance;
        await user.save();

        // Level Up check
        await this.upgradeLevel(user);
      } else if (isDev) {
        // // Award points
        // const newBalance = (user.points || 0) + config.value;
        // await Points.create({
        //   title: "(MOCK) " + config.title,
        //   category: config.category,
        //   point: config.value,
        //   pointBalance: newBalance,
        //   userId: user._id,
        //   userType: this.referreeType,
        //   status: PointsStatus.PENDING,
        // });
        // user.points = newBalance;
        // await user.save();
        // // Level Up check
        // await this.upgradeLevel(user);
      }
    }
  }

  private async checkPointRequirements(
    user: EntityType,
    config: IPointConfig,
    metadata: { amount?: number; value?: number },
  ): Promise<boolean> {
    const minValue = config.minValue || 0;
    const minOccurrence = config.minOccurrence || 0;

    // 1. Check minValue (e.g. order amount or rating value)
    if (minValue > 0) {
      const actualValue = metadata.amount || metadata.value || 0;
      if (actualValue < minValue) return false;
    }

    // 2. Check minOccurrence and structure
    if (minOccurrence > 0) {
      // Handle Streaks (Consecutive days)
      if (
        config.events.includes("*") &&
        (config.structure === "weekly" || config.structure === "monthly")
      ) {
        const streak = await this.countConsecutiveDays(
          user,
          config.minOccurrence || 1,
        );
        if (streak < minOccurrence) return false;
      } else {
        const count = await this.countOccurrences(user, config);
        // If it's a threshold rule (minOccurrence > 1), check if we hit it
        if (minOccurrence > 1) {
          if (count < minOccurrence) return false;
        }
      }

      // Check if already awarded for the current period
      // For minOccurrence === 1 rules (like "Per Delivery"), we skip this check
      // unless it's a milestone or explicitly limited.
      if (
        minOccurrence > 1 ||
        config.structure === "milestone" ||
        config.title.toLowerCase().includes("active")
      ) {
        const alreadyAwarded = await this.isAlreadyAwardedInPeriod(
          user,
          config,
        );
        if (alreadyAwarded) return false;
      }
    }

    return true;
  }

  private async countOccurrences(
    user: EntityType,
    config: IPointConfig,
  ): Promise<number> {
    let startDate: Date | null = null;
    const now = moment();

    if (config.structure === "daily") {
      startDate = now.startOf("day").toDate();
    } else if (config.structure === "weekly") {
      startDate = now.startOf("week").toDate();
    } else if (config.structure === "monthly") {
      startDate = now.startOf("month").toDate();
    }

    const query: any = {
      userId: user._id,
      userType: this.referreeType,
      event: { $in: config.events },
    };

    if (startDate) {
      query.createdAt = { $gte: startDate };
    }

    return await ActivityLog.countDocuments(query);
  }

  private async countConsecutiveDays(
    user: EntityType,
    daysRequested: number,
  ): Promise<number> {
    const startDate = moment()
      .subtract(daysRequested - 1, "days")
      .startOf("day")
      .toDate();

    const activityDays = await ActivityLog.aggregate([
      {
        $match: {
          userId: user._id,
          userType: this.referreeType,
          createdAt: { $gte: startDate },
        },
      },
      {
        $project: {
          day: { $dateToString: { format: "%Y-%m-%d", date: "$createdAt" } },
        },
      },
      { $group: { _id: "$day" } },
      { $sort: { _id: 1 } },
    ]);

    if (activityDays.length < daysRequested) return activityDays.length;

    // Verify they are truly consecutive up to today
    let streak = 0;
    for (let i = 0; i < activityDays.length; i++) {
      const expectedDay = moment(startDate).add(i, "days").format("YYYY-MM-DD");
      if (activityDays[i]._id === expectedDay) {
        streak++;
      } else {
        streak = 0; // Break streak
      }
    }

    return streak;
  }

  private async isAlreadyAwardedInPeriod(
    user: EntityType,
    config: IPointConfig,
  ): Promise<boolean> {
    let startDate: Date | null = null;
    const now = moment();

    if (config.structure === "daily") startDate = now.startOf("day").toDate();
    else if (config.structure === "weekly")
      startDate = now.startOf("week").toDate();
    else if (config.structure === "monthly")
      startDate = now.startOf("month").toDate();
    else if (config.structure === "milestone")
      return (
        (await Points.exists({ userId: user._id, title: config.title })) !==
        null
      );

    if (!startDate) return false;

    const exists = await Points.exists({
      userId: user._id,
      title: config.title,
      createdAt: { $gte: startDate },
    });

    return exists !== null;
  }

  async upgradeLevel(user: EntityType) {
    const [{ totalPoints }] = await Points.aggregate([
      {
        $match: {
          userId: user._id,
          userType: this.referreeType,
          status: {
            $ne: PointsStatus.CREDITED,
          },
          // redeemmed: false,
          // status: PointsStatus.PENDING,
        },
      },
      {
        $group: {
          _id: null,
          totalPoints: { $sum: "$point" },
        },
      },
    ]);

    const points = totalPoints || 0;
    let newLevel: string = "starter";

    if (points >= 4000) newLevel = "legend";
    else if (points >= 3000) newLevel = "champion";
    else if (points >= 2000) newLevel = "ambassador";
    else if (points >= 1000) newLevel = "influencer";
    else newLevel = "starter";

    if (user.level !== newLevel) {
      user.level = newLevel as any;
      await user.save();
    }
  }

  async redeemPoints(user: EntityType) {
    const points = user.points || 0;
    const promotionConfig = await this.getPromotionConfig();
    const threshold = promotionConfig.minThresholdValueToRedeemPoint || 1000;
    const pointRate = promotionConfig.pointRate || 0;

    if (pointRate === 0 || pointRate > 1) {
      throw new CustomError(
        "Points Redemption Program is not available at this moment!",
        400,
      );
    }

    if (points < threshold) {
      throw new CustomError(
        `Minimum ${threshold} points required to redeem!`,
        400,
      );
    }

    const amount = points * pointRate;

    // Credit logic - using abstract method to handle entity specific wallet/transaction types
    await this.creditWallet(user, amount, points);

    // Update Points Ledger
    user.points = 0;
    await user.save();

    await Points.create({
      title: "Points Redemption",
      category: "REDEMPTION",
      point: -points,
      pointBalance: 0,
      userId: user._id,
      userType: this.referreeType,
      status: PointsStatus.CREDITED,
      redeemmed: true,
    });

    await Points.updateMany(
      {
        userId: user._id,
        userType: this.referreeType,
        status: {
          $ne: PointsStatus.REDEEMMED,
        },
      },
      {
        $set: {
          redeemmed: true,
          status: PointsStatus.REDEEMMED,
        },
      },
    );

    return { amount, points };
  }

  /**
   * Abstract method to be implemented by sub-services to handle wallet crediting
   * and creating the appropriate transaction record.
   */
  abstract creditWallet(
    user: EntityType,
    amount: number,
    points: number,
  ): Promise<void>;

  /**
   * Credit the referrer's wallet. Subclasses can override for custom credit logic.
   */
  abstract creditReferrer(
    referrer: any,
    referrerType: string,
    amount: number,
    referral: IReferral,
    description?: string,
  ): Promise<void>;

  /**
   * Check if the referree is eligible for the one-time reward.
   */
  abstract checkEligibilityForReward(referree: EntityType): Promise<boolean>;

  /**
   * Check if the referree is eligible for a passive reward.
   */
  abstract checkEligibilityForPassiveReward(
    referree: EntityType,
    referral: IReferral,
  ): Promise<boolean>;

  // async updateReferralLevel(userId: string, userType: "user" | "driver" | "vendor") {
  //   const Model: any = userType === "user" ? User : userType === "driver" ? Driver : Business;
  //   const entity = await Model.findById(userId);
  //   if (!entity) return;
  //
  //   const successfulReferrals = await Referral.countDocuments({
  //     userId,
  //     userType,
  //     status: "completed",
  //   });
  //
  //   let level: "starter" | "influencer" | "ambassador" | "champion" | "legend" = "starter";
  //   if (successfulReferrals >= 50) level = "legend";
  //   else if (successfulReferrals >= 20) level = "champion";
  //   else if (successfulReferrals >= 10) level = "ambassador";
  //   else if (successfulReferrals >= 5) level = "influencer";
  //
  //   if (entity.level !== level) {
  //     entity.level = level;
  //     await entity.save();
  //   }
  // }

  async getReferrals(
    userId: string,
    options: { page: number; limit: number; referreeType?: string } = {
      page: 1,
      limit: 10,
    },
  ) {
    const userType = this.referreeType;

    if (options?.referreeType) {
      options.referreeType = options.referreeType;
    }

    const skip = (options.page - 1) * options.limit;

    const query: any = {
      userId: new mongoose.Types.ObjectId(userId),
      userType: userType,
    };

    if (options?.referreeType) {
      query.referreeType = options.referreeType;
    }

    const pipeline = [
      {
        $match: query,
      },
      { $sort: { createdAt: -1 as 1 | -1 } },
      { $skip: skip },
      { $limit: options.limit },
      {
        $lookup: {
          from: "users",
          let: { refId: "$referreeId", refType: "$referreeType" },
          pipeline: [
            {
              $match: {
                $expr: {
                  $and: [
                    { $eq: ["$$refType", "user"] },
                    { $eq: ["$_id", "$$refId"] },
                  ],
                },
              },
            },
            {
              $lookup: {
                from: "orders",
                let: { userId: "$_id" },
                pipeline: [
                  {
                    $match: {
                      $expr: {
                        $eq: ["$userId", "$$userId"],
                      },
                      status: "completed",
                    },
                  },
                  { $count: "count" },
                ],
                as: "ordersCount",
              },
            },
            {
              $project: {
                fullname: 1,
                email: 1,
                phone: 1,
                profilePicture: 1,
                orderCount: {
                  $ifNull: [{ $arrayElemAt: ["$ordersCount.count", 0] }, 0],
                },
              },
            },
          ],
          as: "userRef",
        },
      },
      {
        $lookup: {
          from: "drivers",
          let: { refId: "$referreeId", refType: "$referreeType" },
          pipeline: [
            {
              $match: {
                $expr: {
                  $and: [
                    { $eq: ["$$refType", "driver"] },
                    { $eq: ["$_id", "$$refId"] },
                  ],
                },
              },
            },
            {
              $lookup: {
                from: "deliveries",
                let: { driverId: "$_id" },
                pipeline: [
                  {
                    $match: {
                      $expr: {
                        $eq: ["$driverId", "$$driverId"],
                      },
                      completed: true,
                    },
                  },
                  { $count: "count" },
                ],
                as: "deliveriesCount",
              },
            },
            {
              $project: {
                fullname: 1,
                email: 1,
                phone: 1,
                profilePicture: 1,
                deliveryCount: {
                  $ifNull: [{ $arrayElemAt: ["$deliveriesCount.count", 0] }, 0],
                },
              },
            },
          ],
          as: "driverRef",
        },
      },
      {
        $lookup: {
          from: "businesses",
          let: { refId: "$referreeId", refType: "$referreeType" },
          pipeline: [
            {
              $match: {
                $expr: {
                  $and: [
                    { $eq: ["$$refType", "vendor"] },
                    { $eq: ["$_id", "$$refId"] },
                  ],
                },
              },
            },
            {
              $lookup: {
                from: "orders",
                let: { businessId: "$_id" },
                pipeline: [
                  {
                    $match: {
                      $expr: {
                        $eq: ["$businessId", "$$businessId"],
                      },
                      status: "completed",
                    },
                  },
                  { $count: "count" },
                ],
                as: "ordersCount",
              },
            },
            {
              $project: {
                name: 1,
                email: 1,
                phone: 1,
                logoUrl: 1,
                orderCount: {
                  $ifNull: [{ $arrayElemAt: ["$ordersCount.count", 0] }, 0],
                },
              },
            },
          ],
          as: "businessRef",
        },
      },
      {
        $addFields: {
          referreeDetails: {
            $switch: {
              branches: [
                {
                  case: { $eq: ["$referreeType", "driver"] },
                  then: { $arrayElemAt: ["$driverRef", 0] },
                },
                {
                  case: { $eq: ["$referreeType", "vendor"] },
                  then: { $arrayElemAt: ["$businessRef", 0] },
                },
                {
                  case: { $eq: ["$referreeType", "user"] },
                  then: { $arrayElemAt: ["$userRef", 0] },
                },
              ],
              default: null,
            },
          },
        },
      },
      {
        $project: {
          _id: 1,
          userId: 1,
          userType: 1,
          referreeId: 1,
          referreeType: 1,
          code: 1,
          earnings: 1,
          status: 1,
          expiresAt: 1,
          createdAt: 1,
          referree: {
            fullname: {
              $ifNull: [
                {
                  $cond: {
                    if: { $eq: ["$referreeType", "vendor"] },
                    then: "$referreeDetails.name",
                    else: "$referreeDetails.fullname",
                  },
                },
                null,
              ],
            },
            email: { $ifNull: ["$referreeDetails.email", null] },
            phone: { $ifNull: ["$referreeDetails.phone", null] },
            profilePicture: {
              $ifNull: [
                {
                  $cond: {
                    if: { $eq: ["$referreeType", "vendor"] },
                    then: "$referreeDetails.logoUrl",
                    else: "$referreeDetails.profilePicture",
                  },
                },
                null,
              ],
            },
            deliveryCount: {
              $cond: {
                if: { $eq: ["$referreeType", "driver"] },
                then: { $ifNull: ["$referreeDetails.deliveryCount", 0] },
                else: "$$REMOVE",
              },
            },
            orderCount: {
              $cond: {
                if: {
                  $or: [
                    { $eq: ["$referreeType", "user"] },
                    { $eq: ["$referreeType", "vendor"] },
                  ],
                },
                then: { $ifNull: ["$referreeDetails.orderCount", 0] },
                else: "$$REMOVE",
              },
            },
          },
        },
      },
    ];

    const [docs, totalDocs] = await Promise.all([
      Referral.aggregate(pipeline),
      Referral.countDocuments({
        userId: new mongoose.Types.ObjectId(userId),
        userType: "user",
      }),
    ]);

    const totalPages = Math.ceil(totalDocs / options.limit);
    const page = options.page;

    return {
      docs,
      totalDocs,
      limit: options.limit,
      page,
      totalPages,
      pagingCounter: skip + 1,
      hasPrevPage: page > 1,
      hasNextPage: page < totalPages,
      prevPage: page > 1 ? page - 1 : null,
      nextPage: page < totalPages ? page + 1 : null,
    };
  }

  async getConfig() {
    const promotionConfig = await this.getPromotionConfig();
    const entityKey = this.promotionMap[this.referreeType] || "customers";
    const configPath = this.getConfigPath(promotionConfig, entityKey) as any;
    const settings = await SettingsService.getSettingsCached();

    return {
      referrals: {
        refereeRewardValue: configPath?.referee?.reward?.amount,
        referrerRewardValue: configPath?.referrer?.reward?.amount,
        referrerRewardEnabled: configPath?.referrer?.reward?.enabled,
        referrerPassiveRewardValue: configPath?.referrer?.passiveReward?.amount,
        referrerPassiveRewardDuration:
          configPath?.referrer?.passiveReward?.duration,
        referrerPassiveRewardEnabled:
          configPath?.referrer?.passiveReward?.enabled,

        ...(configPath?.customers
          ? {
              customer: {
                refereeRewardValue:
                  configPath?.customers?.referee?.reward?.amount,
                refereeRewardEnabled:
                  configPath?.customers?.referee?.reward?.enabled,
                referrerRewardValue:
                  configPath?.customers?.referrer?.reward?.amount,
                referrerRewardEnabled:
                  configPath?.customers?.referrer?.reward?.enabled,
              },
            }
          : {}),
      },
      points: {
        howToEarnPoints:
          configPath?.points?.map((p: any) => ({
            title: p.title,
            subtitle: `+${p.value} pts`,
          })) || [],
      },
      levels: settings.levelConfig,
    };
  }

  async getPoints(
    userId: string,
    options: { page: number; limit: number } = { page: 1, limit: 10 },
  ) {
    const skip = (options.page - 1) * options.limit;

    const query: any = {
      userId: new mongoose.Types.ObjectId(userId),
      userType: this.referreeType,
    };

    const pipeline = [
      { $match: query },
      { $sort: { createdAt: -1 as 1 | -1 } },
      { $skip: skip },
      { $limit: options.limit },
    ];

    const [docs, totalDocs] = await Promise.all([
      Points.aggregate(pipeline),
      Points.countDocuments(query),
    ]);

    const totalPages = Math.ceil(totalDocs / options.limit);
    const page = options.page;

    return {
      docs,
      totalDocs,
      limit: options.limit,
      page,
      totalPages,
      pagingCounter: skip + 1,
      hasPrevPage: page > 1,
      hasNextPage: page < totalPages,
      prevPage: page > 1 ? page - 1 : null,
      nextPage: page < totalPages ? page + 1 : null,
    };
  }

  async getEarnings(userId: string) {
    const userObjectId = new mongoose.Types.ObjectId(userId);

    const [referralsStats] = await Referral.aggregate([
      { $match: { userId: userObjectId, userType: this.referreeType } },
      {
        $group: {
          _id: null,
          earnings: { $sum: "$earnings" },
        },
      },
    ]);

    return referralsStats?.earnings || 0;
  }

  async getInfo(userId: string) {
    const userObjectId = new mongoose.Types.ObjectId(userId);

    const [referralsStats] = await Referral.aggregate([
      { $match: { userId: userObjectId, userType: this.referreeType } },
      {
        $group: {
          _id: null,
          total: { $sum: 1 },
          pending: { $sum: { $cond: [{ $eq: ["$status", "pending"] }, 1, 0] } },
          active: { $sum: { $cond: [{ $eq: ["$status", "active"] }, 1, 0] } },
          completed: {
            $sum: { $cond: [{ $eq: ["$status", "completed"] }, 1, 0] },
          },
          earnings: { $sum: "$earnings" },
          earningsToday: {
            $sum: {
              $cond: [
                { $gte: ["$createdAt", moment().startOf("day").toDate()] },
                "$earnings",
                0,
              ],
            },
          },
        },
      },
    ]);

    const EntityModel = this.detectEntity();
    const entity = await EntityModel.findById(userId).select("points");

    const [pointsStats] = await Points.aggregate([
      {
        $match: {
          userId: userObjectId,
          userType: this.referreeType,
          status: { $ne: PointsStatus.CREDITED },
        },
      },
      {
        $group: {
          _id: null,
          lifetimePoints: { $sum: "$point" },
          pointsMadeThisMonth: {
            $sum: {
              $cond: [
                { $gte: ["$createdAt", moment().startOf("month").toDate()] },
                "$point",
                0,
              ],
            },
          },
        },
      },
    ]);

    return {
      referrals: {
        total: referralsStats?.total || 0,
        pending: referralsStats?.pending || 0,
        active: referralsStats?.active || 0,
        completed: referralsStats?.completed || 0,
        earnings: referralsStats?.earnings || 0,
        earningsToday: referralsStats?.earningsToday || 0,
      },
      points: {
        total: entity?.points || 0,
        pointsMadeThisMonth: pointsStats?.pointsMadeThisMonth || 0,
        lifetimePoints: pointsStats?.lifetimePoints || 0,
      },
    };
  }

  async stats(userId: string) {
    const userObjectId = new mongoose.Types.ObjectId(userId);

    const EntityModel = this.detectEntity() as any;
    const entity = await EntityModel.findById(userId).select("points level");
    const totalPointsValue = entity?.points || 0;

    const [thisMonthPointsAgg] = await Points.aggregate([
      {
        $match: {
          userId: userObjectId,
          userType: this.referreeType,
          status: PointsStatus.PENDING,
          createdAt: { $gte: moment().startOf("month").toDate() },
        },
      },
      { $group: { _id: null, total: { $sum: "$point" } } },
    ]);
    const pointsThisMonth = thisMonthPointsAgg?.total || 0;

    const distributionAgg = await Points.aggregate([
      {
        $match: {
          userId: userObjectId,
          userType: this.referreeType,
          status: PointsStatus.PENDING,
        },
      },
      {
        $group: {
          _id: "$category",
          total: { $sum: "$point" },
        },
      },
    ]);

    const distributionMap: any = {
      Orders: 0,
      Ratings: 0,
      Milestones: 0,
      Referrals: 0,
    };
    distributionAgg.forEach((d) => {
      if (d._id) distributionMap[d._id] = d.total;
    });

    const weeklyPointsAgg = await Points.aggregate([
      {
        $match: {
          userId: userObjectId,
          userType: this.referreeType,
          status: PointsStatus.PENDING,
          createdAt: { $gte: moment().startOf("isoWeek").toDate() },
        },
      },
      {
        $group: {
          _id: { $dayOfWeek: "$createdAt" },
          total: { $sum: "$point" },
        },
      },
    ]);

    const daysMap = {
      2: "Mon",
      3: "Tue",
      4: "Wed",
      5: "Thu",
      6: "Fri",
      7: "Sat",
      1: "Sun",
    };
    const pointsGrowthTrend = [
      { day: "Mon", points: 0 },
      { day: "Tue", points: 0 },
      { day: "Wed", points: 0 },
      { day: "Thu", points: 0 },
      { day: "Fri", points: 0 },
      { day: "Sat", points: 0 },
      { day: "Sun", points: 0 },
    ];

    weeklyPointsAgg.forEach((w) => {
      const dayName = (daysMap as any)[w._id];
      const idx = pointsGrowthTrend.findIndex((d) => d.day === dayName);
      if (idx !== -1) pointsGrowthTrend[idx].points = w.total;
    });

    const thirtyDaysAgo = moment().subtract(30, "days").toDate();
    const activeDaysAgg = await ActivityLog.aggregate([
      {
        $match: {
          userId: userId.toString(),
          userType: this.referreeType,
          createdAt: { $gte: thirtyDaysAgo },
        },
      },
      {
        $group: {
          _id: { $dateToString: { format: "%Y-%m-%d", date: "$createdAt" } },
        },
      },
      {
        $count: "activeDays",
      },
    ]);

    const activeDaysRaw = activeDaysAgg[0]?.activeDays || 0;
    const consistencyPercentage = Math.round((activeDaysRaw / 30) * 100);

    let consistencySubtitle = "Getting started";
    if (consistencyPercentage >= 80)
      consistencySubtitle = "Elite performance tier";
    else if (consistencyPercentage >= 50)
      consistencySubtitle = "Highly consistent";
    else if (consistencyPercentage >= 20)
      consistencySubtitle = "Showing promise";

    const milestonePoints =
      distributionMap[IPointCategory.MILESTONE] ||
      distributionMap[IPointCategory.BONUS] ||
      0;

    return {
      totalPoints: {
        value: totalPointsValue,
        subtitle: `+${pointsThisMonth} this month`,
      },
      milestoneBonuses: {
        value: milestonePoints,
        subtitle: "Active",
      },
      consistencyRating: {
        value: `${consistencyPercentage}%`,
        subtitle: consistencySubtitle,
      },
      pointsGrowthTrend,
      pointsDistribution: [
        {
          name: "Orders",
          value: distributionMap[IPointCategory.ORDER_FULFILLMENT] || 0,
        },
        {
          name: "Ratings",
          value: distributionMap[IPointCategory.RATING] || 0,
        },
        {
          name: "Bonuses",
          value:
            distributionMap[IPointCategory.BONUS] ||
            distributionMap[IPointCategory.MILESTONE] ||
            0,
        },
        {
          name: "Referrals",
          value: distributionMap[IPointCategory.REFERRAL] || 0,
        },
      ],
    };
  }
}
