import { IReferral } from "@/api/v1/models/Referral.model";
import { IUser } from "@/api/v1/models/User.model";
import { getReference } from "@/api/v1/utils";
import UserWalletService from "../../users/userwallet.service";
import Order from "@/api/v1/models/Order.model";
import { IBusiness } from "@/api/v1/models/Business.model";
import VendorTransaction from "@/api/v1/models/VendorTransaction.model";
import BusinessService from "../../business/business.service";
import OutletWalletService from "../../outlets/outlets.wallet.service";
import { BasePromotionsService, EntityType } from "./base";

class UserPromotionsServiceImpl extends BasePromotionsService {
  referreeType = "user";
  allowedReferrerTypes = ["user", "vendor"];

  /**
   * For users: if the referrer is a vendor referring a customer,
   * use the nested vendors.customers config path.
   * Otherwise, use the default referrerEntity config.
   */
  getConfigPath(promotionConfig: any, referrerEntity: string) {
    if (referrerEntity === "vendors") {
      return promotionConfig.vendors.customers;
    }
    return promotionConfig[referrerEntity];
  }

  async creditReferrer(
    referrer: any,
    referrerType: string,
    amount: number,
    referral: IReferral,
    description: string = "Referral Reward",
  ) {
    if (referrerType === "vendor") {
      await this.setupCreditWalletForVendor(
        referrer,
        amount,
        referral,
        description,
      );
    } else if (referrerType === "user") {
      await this.processCreditPayment(referrer, amount, referral, description);
    }
  }

  async checkEligibilityForReward(referree: EntityType) {
    const user = referree as IUser;
    if (user.referralApplied) return false;

    const orderCount = await Order.countDocuments({
      userId: user._id,
      status: "completed",
    });

    return orderCount == 1;
  }

  async checkEligibilityForPassiveReward(
    referree: EntityType,
    _referral: IReferral,
  ): Promise<boolean> {
    const user = referree as IUser;

    // // Check expiry
    // if (new Date(referral.expiresAt) < new Date()) {
    //   return false;
    // }

    const orderCount = await Order.countDocuments({
      userId: user._id,
      status: "completed",
    });

    return orderCount > 0;
  }

  // ─── Credit helpers ────────────────────────────────────────────────

  async processCreditPayment(
    user: IUser,
    amount: number,
    referral?: IReferral,
    description: string = "Referral Reward",
  ) {
    const { transaction } = await UserWalletService.initiateCreditTransaction(
      user!._id,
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

  async creditWallet(user: EntityType, amount: number, points: number) {
    const usr = user as IUser;
    const { transaction } = await UserWalletService.initiateCreditTransaction(
      usr._id,
      Number(amount),
      {
        userTransactionType: "loyaltypoint" as any,
        transactionType: "credit",
        amount: Number(amount),
        netAmount: Number(amount),
        currency: "NGN",
        balanceBefore: usr.wallet?.balance || 0,
        reference: getReference(),
        status: "successful",
        providerFee: 0,
        paymentChannel: "wallet",
        meta: {},
        description: `Redeemed ${points} points for wallet credit`,
      },
    );

    await this.postRewardPayout(Number(amount), transaction, "Transaction", {
      description: `Points Redemption (${points} pts)`,
      userId: usr._id,
      userType: this.referreeType,
      pointsRedeemed: points,
    });
  }

  async setupCreditWalletForVendor(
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

      // if (referral) {
      //   await referral.updateOne({
      //     $inc: {
      //       earnings: amount,
      //     },
      //   });
      // }

      // Record as pending in PlatformTransaction — will be promoted to successful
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
}

const UserPromotionsService = new UserPromotionsServiceImpl();
export default UserPromotionsService;
