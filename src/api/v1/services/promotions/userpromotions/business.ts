import Referral, { IReferral } from "@/api/v1/models/Referral.model";
import { IBusiness } from "@/api/v1/models/Business.model";
import User, { IUser } from "@/api/v1/models/User.model";
import Order from "@/api/v1/models/Order.model";
import VendorTransaction from "@/api/v1/models/VendorTransaction.model";
import Outlet from "@/api/v1/models/Outlet.model";
import { CustomError, getReference } from "@/api/v1/utils";
import BusinessService from "../../business/business.service";
import OutletWalletService from "../../outlets/outlets.wallet.service";
import UserWalletService from "../../users/userwallet.service";
import { BasePromotionsService, EntityType } from "./base";

class BusinessPromotionsServiceImpl extends BasePromotionsService {
  referreeType = "vendor";
  allowedReferrerTypes = ["vendor", "user"];

  /**
   * For vendor-to-vendor referrals, the referrer config is at
   * promotionConfig.vendors.referrer (direct vendor config).
   *
   * For customer-to-vendor referrals (influencer mode), the referrer config
   * is at promotionConfig.customers.vendors.
   */
  getConfigPath(promotionConfig: any, referrerEntity: string) {
    if (referrerEntity === "customers") {
      return promotionConfig.customers.vendors;
    }
    return promotionConfig[referrerEntity];
  }

  /**
   * Override to enforce influencer mode for user referrers.
   * Only users with influencerMode: true can refer vendors.
   */
  async detectReferringEntity(referredByCode: string) {
    const result = await super.detectReferringEntity(referredByCode);

    if (result.userType === "user") {
      const user = result.referrer as IUser;
      if (!user.influencerMode) {
        throw new CustomError("This referral code is not supported!", 400);
      }
    }

    return result;
  }

  async creditReferrer(
    referrer: any,
    referrerType: string,
    amount: number,
    referral: IReferral,
    description: string = "Referral Reward",
  ) {
    if (referrerType === "user") {
      // Credit the influencer user's wallet
      await this.processCreditPaymentForUser(
        referrer,
        amount,
        referral,
        description,
      );
    } else {
      // For vendor-to-vendor: credit the referrer vendor's outlet wallet
      await this.processCreditPaymentForVendor(
        referrer,
        amount,
        referral,
        description,
      );
    }
  }

  async checkEligibilityForReward(referree: EntityType) {
    const business = referree as IBusiness;
    if (business.referralApplied) return false;
    // Vendor instant reward is on SIGNUP, so just check if not already applied
    return true;
  }

  async checkEligibilityForPassiveReward(
    _referree: EntityType,
    _referral: IReferral,
  ): Promise<boolean> {
    // Vendors don't have passive rewards currently

    // // Check expiry
    // if (new Date(referral.expiresAt) < new Date()) {
    //   return false;
    // }

    return true;
  }

  // ─── Credit helper ─────────────────────────────────────────────────

  async processCreditPaymentForVendor(
    business: IBusiness,
    amount: number,
    referral?: IReferral,
    description: string = "Referral Reward",
  ) {
    const outlet = await BusinessService.getHQorMainOutlet(
      business._id.toString(),
    );

    if (!outlet) return;

    const orderCount = await Order.countDocuments({
      businessId: business._id,
      status: "completed",
    });

    if (orderCount > 0) {
      const { transaction } =
        await OutletWalletService.initiateCreditTransaction(
          outlet._id,
          amount,
          {
            ownerId: outlet._id,
            userTransactionType: "referral",
            transactionType: "credit",
            amount: Number(amount),
            netAmount: Number(amount),
            currency: "NGN",
            balanceBefore: outlet.wallet?.balance || 0,
            provider: "quickli",
            reference: getReference(),
            status: "successful",
            providerFee: 0,
            paymentChannel: "wallet",
            meta: {},
            description,
            referralId: referral?._id,
          },
        );

      await this.postRewardPayout(
        Number(amount),
        transaction,
        "VendorTransaction",
        { description, referralId: referral?._id },
      );

      if (referral) {
        await referral.updateOne({
          $inc: {
            earnings: amount,
          },
        });
      }
    } else {
      // Create pending transaction if no orders yet
      const pendingTrx = await VendorTransaction.create({
        ownerId: outlet._id,
        userTransactionType: "referral",
        transactionType: "credit",
        amount: Number(amount),
        netAmount: Number(amount),
        currency: "NGN",
        balanceBefore: outlet.wallet?.balance || 0,
        balance: outlet.wallet?.balance || 0,
        provider: "quickli",
        reference: getReference(),
        status: "pending",
        providerFee: 0,
        paymentChannel: "wallet",
        meta: {},
        description: `${description} (pending first order)`,
        referralId: referral?._id,
      });

      // Record as pending in PlatformTransaction — promoted to successful
      // in releasePendingRewards() once the vendor completes their first order.
      await this.postRewardPayout(
        Number(amount),
        pendingTrx,
        "VendorTransaction",
        {
          description: `${description} (pending first order)`,
          referralId: referral?._id,
        },
      );
    }
  }

  /**
   * Credit an influencer user's wallet for a customer-to-vendor referral.
   */
  async processCreditPaymentForUser(
    user: IUser,
    amount: number,
    referral?: IReferral,
    description: string = "Referral Reward",
  ) {
    const { transaction } = await UserWalletService.initiateCreditTransaction(
      user._id,
      Number(amount),
      {
        userTransactionType: "referral",
        transactionType: "credit",
        amount: Number(amount),
        netAmount: Number(amount),
        currency: "NGN",
        balanceBefore: user.wallet?.balance || 0,
        reference: getReference(),
        status: "successful",
        providerFee: 0,
        paymentChannel: "wallet",
        meta: {},
        description,
        referralId: referral?._id,
      },
    );

    await this.postRewardPayout(Number(amount), transaction, "Transaction", {
      description,
      referralId: referral?._id,
    });

    if (referral) {
      await referral.updateOne({
        $inc: {
          earnings: amount,
        },
      });
    }
  }

  async creditWallet(business: EntityType, amount: number, points: number) {
    const bus = business as IBusiness;
    const outlet = await BusinessService.getHQorMainOutlet(bus._id.toString());

    if (!outlet) return;

    const { transaction } = await OutletWalletService.initiateCreditTransaction(
      outlet._id,
      Number(amount),
      {
        ownerId: outlet._id,
        userTransactionType: "loyaltypoint" as any,
        transactionType: "credit",
        amount: Number(amount),
        netAmount: Number(amount),
        currency: "NGN",
        balanceBefore: outlet.wallet?.balance || 0,
        provider: "quickli",
        reference: getReference(),
        status: "successful",
        providerFee: 0,
        paymentChannel: "wallet",
        meta: {},
        description: `Redeemed ${points} points for wallet credit`,
      },
    );

    await this.postRewardPayout(
      Number(amount),
      transaction,
      "VendorTransaction",
      {
        description: `Points Redemption (${points} pts)`,
        userId: bus._id,
        userType: this.referreeType,
        pointsRedeemed: points,
      },
    );
  }

  async releasePendingRewards(businessId: string | any) {
    const orderCount = await Order.countDocuments({
      businessId,
      status: "completed",
    });

    if (orderCount === 0) return;

    // Find all outlets for this business
    const businessOutlets = await Outlet.find({
      businessId,
    });
    const outletIds = businessOutlets.map((o) => o._id);

    // Find all pending referrals for these outlets
    const pendingReferrals = await VendorTransaction.find({
      ownerId: { $in: outletIds },
      status: "pending",
      userTransactionType: "referral",
    });

    if (pendingReferrals.length === 0) return;

    for (const trx of pendingReferrals) {
      // Credit the individual outlet wallet
      const { transaction } =
        await OutletWalletService.initiateCreditTransaction(
          trx.ownerId as any,
          trx.amount,
          {
            query: {
              _id: trx._id,
            },
            status: "successful",
            description: "Referral reward",
          },
        );

      // Update the original pending transaction to successful/processed
      // await trx.updateOne({
      //   status: "successful",
      //   description: "Referral reward (activated)",
      // });

      await this.postRewardPayout(
        transaction.amount,
        transaction,
        "VendorTransaction",
        { description: "Referral Reward" },
      );

      // Update the referral earnings record if present
      if (trx.referralId) {
        await Referral.updateOne(
          { _id: trx.referralId },
          {
            $inc: {
              earnings: trx.amount,
            },
          },
        );
      }
    }
  }
}

const BusinessPromotionsService = new BusinessPromotionsServiceImpl();
export default BusinessPromotionsService;
