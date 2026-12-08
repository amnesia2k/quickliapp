import { IReferral } from "@/api/v1/models/Referral.model";
import { IDriver } from "@/api/v1/models/Driver.model";
import { getReference } from "@/api/v1/utils";
import Delivery from "@/api/v1/models/Delivery.model";
import DriversWalletService from "../../drivers/drivers.wallet.service";
import { BasePromotionsService, EntityType } from "./base";

class DriverPromotionsServiceImpl extends BasePromotionsService {
  referreeType = "driver";
  allowedReferrerTypes = ["driver"];

  /**
   * For rider referrals, config is at promotionConfig.riders
   */
  getConfigPath(promotionConfig: any, referrerEntity: string) {
    return promotionConfig[referrerEntity];
  }

  async creditReferrer(
    referrer: any,
    referrerType: string,
    amount: number,
    referral: IReferral,
    description: string = "Referral Reward",
  ) {
    if (referrerType === "driver") {
      await this.processCreditPaymentForDriver(
        referrer,
        amount,
        referral,
        description,
      );
    } else {
      // Fallback: if a user or vendor referred a driver, credit their wallet
      // For now, only driver-to-driver is expected
      await this.processCreditPaymentForDriver(
        referrer,
        amount,
        referral,
        description,
      );
    }
  }

  async checkEligibilityForReward(referree: EntityType) {
    const driver = referree as IDriver;
    if (driver.referralApplied) return false;
    // Riders have no instant reward currently (enabled: false in config)
    return true;
  }

  async checkEligibilityForPassiveReward(
    referree: EntityType,
    _referral: IReferral,
  ): Promise<boolean> {
    const driver = referree as IDriver;

    // // Check expiry
    // if (new Date(referral.expiresAt) < new Date()) {
    //   return false;
    // }

    // Rider must have completed more than 1 delivery
    const deliveryCount = await Delivery.countDocuments({
      driverId: driver._id,
      completed: true,
    });

    return deliveryCount > 0;
  }

  // ─── Credit helper ─────────────────────────────────────────────────

  async processCreditPaymentForDriver(
    driver: IDriver,
    amount: number,
    referral?: IReferral,
    description: string = "Referral Reward",
  ) {
    const { transaction } =
      await DriversWalletService.initiateCreditTransaction(
        driver._id,
        Number(amount),
        {
          driverTransactionType: "referral" as any,
          transactionType: "credit",
          amount: Number(amount),
          netAmount: Number(amount),
          currency: "NGN",
          balanceBefore: driver.wallet?.balance || 0,
          reference: getReference(),
          status: "successful",
          providerFee: 0,
          paymentChannel: "wallet",
          paymentMethod: "wallet",
          meta: {},
          description,
          referralId: referral?._id,
        },
      );

    await this.postRewardPayout(
      Number(amount),
      transaction,
      "DriverTransaction",
      { description, referralId: referral?._id },
    );

    if (referral) {
      await referral.updateOne({
        $inc: {
          earnings: amount,
        },
      });
    }
  }

  async creditWallet(driver: EntityType, amount: number, points: number) {
    const drv = driver as IDriver;
    const { transaction } =
      await DriversWalletService.initiateCreditTransaction(
        drv._id,
        Number(amount),
        {
          driverTransactionType: "loyaltypoint" as any,
          transactionType: "credit",
          amount: Number(amount),
          netAmount: Number(amount),
          currency: "NGN",
          balanceBefore: drv.wallet?.balance || 0,
          reference: getReference(),
          status: "successful",
          providerFee: 0,
          paymentChannel: "wallet",
          paymentMethod: "wallet",
          meta: {},
          description: `Redeemed ${points} points for wallet credit`,
        },
      );

    await this.postRewardPayout(
      Number(amount),
      transaction,
      "DriverTransaction",
      {
        description: `Points Redemption (${points} pts)`,
        userId: drv._id,
        userType: this.referreeType,
        pointsRedeemed: points,
      },
    );
  }
}

const DriverPromotionsService = new DriverPromotionsServiceImpl();
export default DriverPromotionsService;
