import moment from "moment";
import { ObjectId } from "mongoose";
import Outlet from "../../models/Outlet.model";
import VendorTransaction, {
  IVendorTransaction,
} from "../../models/VendorTransaction.model";
import { IVendorTransactionAndQuery } from "../../models/VendorTransaction.model";
import { CustomError, getReference, toFixedTrunc } from "../../utils";
import OtpService from "../otp/otp.service";
import emailEmitter, { EmailEvents } from "../../events/email/email.event";
import bankAccountService from "../bankaccount/bankaccount.service";
import PaystackService from "../paystack/paystack.service";
import { TransferInitiated } from "../paystack/paystack-sdk/transfer/interface";
import Settings from "../../models/Settings.model";
import SettingsService from "../settings/settings.service";
import Business from "../../models/Business.model";

export class OutletWalletServiceImpl {
  async debit(outletId: ObjectId | string, amount: number) {
    const outlet = await Outlet.findByIdAndUpdate(
      outletId,
      {
        $inc: {
          "wallet.balance": -amount,
        },
      },
      {
        new: true,
      },
    ).select("wallet");

    if (!outlet) throw new CustomError("WALLET_NOT_FOUND", 406);
    return outlet.wallet;
  }

  async credit(outletId: ObjectId | string, amount: number) {
    const outlet = await Outlet.findByIdAndUpdate(
      outletId,
      {
        $inc: {
          "wallet.balance": amount,
        },
      },
      {
        new: true,
      },
    ).select("wallet");

    console.log({ outlet });

    if (!outlet) throw new CustomError("WALLET_NOT_FOUND", 406);
    return outlet.wallet;
  }

  async initiateDebitTransaction(
    outletId: ObjectId | string,
    amount: number,
    trxData: Partial<IVendorTransactionAndQuery>,
  ) {
    const wallet = await this.debit(outletId, amount);

    let transaction: IVendorTransaction;
    if (trxData?.query) {
      const query = trxData.query;
      delete trxData["query"];
      transaction = await VendorTransaction.findOneAndUpdate(
        query,
        {
          transactionType: "debit",
          balance: wallet.balance,
          ...trxData,
        },
        {
          new: true,
          upsert: true,
        },
      );
    } else {
      transaction = await VendorTransaction.create({
        transactionType: "debit",
        amount,
        netAmount: amount,
        ownerId: outletId,
        balance: wallet.balance,
        paymentMethod: "wallet",
        ...trxData,
      });
    }

    return { wallet, transaction: transaction?.toJSON() as IVendorTransaction };
  }

  async initiateCreditTransaction(
    outletId: ObjectId | string,
    amount: number,
    trxData: Partial<IVendorTransactionAndQuery>,
  ) {
    const wallet = await this.credit(outletId, amount);

    let transaction: IVendorTransaction;
    if (trxData?.query) {
      const query = trxData.query;
      delete trxData["query"];
      transaction = await VendorTransaction.findOneAndUpdate(
        query,
        {
          transactionType: "credit",
          balance: wallet.balance,
          ...trxData,
        },
        {
          new: true,
          upsert: true,
        },
      );
    } else {
      transaction = await VendorTransaction.create({
        transactionType: "credit",
        amount,
        netAmount: amount,
        ownerId: outletId,
        balance: wallet.balance,
        paymentMethod: "wallet",
        ...trxData,
      });
    }

    return { wallet, transaction: transaction?.toJSON() as IVendorTransaction };
  }

  async getWallet(outletId: ObjectId | string) {
    const outlet = await Outlet.findById(outletId).select("wallet");
    return outlet?.wallet ?? null;
  }

  async checkPayoutSchedule() {
    const settings = await SettingsService.getSettingsCached();
    const schedules = settings.vendor.payoutSchedule;

    // Check if today is a valid withdrawal day (using Nigeria timezone - Africa/Lagos, UTC+1)
    const today = moment().utcOffset("+01:00").format("dddd").toLowerCase();
    const isValidDay = schedules.days.some(
      (day) => day.toLowerCase() === today,
    );

    if (!isValidDay) {
      throw new CustomError("Cannot process withdrawals at this moment", 400);
    }
  }

  // For implementation by you
  async withdraw(
    outletId: ObjectId | string,
    payload: {
      amount: number;
      bankAccountId: string;
      otp: string;
    },
  ) {
    const { otp, amount, bankAccountId } = payload;
    const outlet = (await Outlet.findById(outletId))!;
    const { wallet } = outlet;

    let bankAccount =
      await bankAccountService.getBankAccountById(bankAccountId);

    if (!bankAccount) {
      throw new CustomError("Bankaccount not found!", 404);
    }

    const isValidOtp = await OtpService.verifyOtp(otp, {
      email: outlet.email,
      role: "outlet/withdrawl",
    });

    if (!isValidOtp) {
      throw new CustomError("Invalid or expired verification code.", 400);
    }
    const balance = wallet.balance;

    // check balance
    if (Number(amount) > balance) {
      throw new CustomError("INSUFFICIENT_BALANCE", 406);
    }

    if (!bankAccount?.paymentRecipientCode) {
      bankAccount = await bankAccountService.addRecipientCode(bankAccount);
    }
    const date = moment().format("MMM-DD-YYYY").toUpperCase();
    const reference = getReference();

    // Implement withdraw logic here
    let transfer: TransferInitiated = {} as TransferInitiated;
    try {
      transfer = (await PaystackService.transfer.initiate({
        amount: Number((amount * 100).toFixed()),
        reason: `${date}/Payout from QuickliApp`,
        recipient: bankAccount!.paymentRecipientCode,
        source: "balance",
        reference,
        currency: bankAccount?.currency,
      })) as TransferInitiated;
    } catch (error: any) {
      if (
        error.message === "Your balance is not enough to fulfil this request"
      ) {
        console.log(
          `ALERT: TOPUP YOUR PAYSTACK BALANCE, Someone just requested N${amount}`,
        );
      }

      throw new CustomError(
        "Could Not make this Withdrawal Happen, Please try again Later!",
        500,
        error.response.data,
      );
    }

    const payment = transfer.data;
    const { status } = payment;

    if (status === "failed") {
      throw new CustomError(
        "Could Not make this Withdrawal Happen, Please try again Later!",
        500,
      );
    }

    const successResponses = ["success"];

    // Use initiateDebitTransaction on Vendor wallet for vendor withdrawal
    const { transaction } = await this.initiateDebitTransaction(
      outlet._id,
      amount,
      {
        reference,
        status: successResponses.includes(status)
          ? "successful"
          : (status as any),
        userTransactionType: "withdrawal",
        transactionType: "debit",
        description: "Withdrawal",
        amount: Number(amount),
        netAmount: Number(amount),
        currency: bankAccount?.currency || "NGN",
        balanceBefore: balance,
        balance: balance - Number(amount),
        provider: "paystack",
        providerFee: 0,
        paymentChannel: "paystack",
        paymentMethod: "bank_transfer",
        meta: payment,
        // Add any additional fields if needed (e.g. orderId if withdrawal mapped to orders)
      },
    );

    return {
      transfer: payment,
      transaction,
    };
  }

  async requestWithdrawalOtp(
    outletId: ObjectId | string,
    { amount }: { amount: number },
  ) {
    const outlet = (await Outlet.findById(outletId))!;
    // Implement requestWithdrawalOtp logic here

    // check balance
    if (Number(amount) > outlet.wallet.balance) {
      throw new CustomError("INSUFFICIENT_BALANCE", 406);
    }

    const email = outlet.email;

    if (!email) {
      throw new CustomError(
        "Kindly add your email to this outlet to Proceed",
        406,
      );
    }

    await this.checkPayoutSchedule();

    const emailOtp = await OtpService.generate({
      email,
      role: "outlet/withdrawl",
      method: "email",
    });

    emailEmitter.emit(EmailEvents.SEND_DYNAMIC_EMAIL, {
      to: email,
      subject: "Verify your Email",
      template: "email_verification",
      context: {
        otp: emailOtp.code,
        firstName: outlet.name?.split(" ")?.[0] || outlet.name || "there",
      },
    });

    // const phoneOtp = await OtpService.generate({
    //     phone,
    //     role: "signup_vendor",
    //   });
    //   await TermiService.send(phone, SmsMessages.verification(phoneOtp.code));

    return {
      requested: true,
    };
  }

  /**
   * Mock payin: credits the outlet's wallet and creates an order_payment VendorTransaction.
   * This simulates a payment into the outlet's wallet.
   * All required VendorTransaction fields should be filled.
   *
   * @param outletId - The outlet's ObjectId or string ID
   * @param amount - Amount to credit
   * @param meta - Optional meta object to attach to the transaction
   * @returns updated wallet and transaction
   */
  async mockPayinOrderPayment(
    outletId: ObjectId | string,
    amount: number,
    meta?: any,
  ) {
    // Fetch the outlet for balanceBefore and currency information
    const outlet = await Outlet.findById(outletId).select("wallet");
    if (!outlet) throw new CustomError("Outlet not found", 404);

    // Default currency to NGN if not found on wallet
    const currency = outlet.wallet?.currency || "NGN";
    const balanceBefore = outlet.wallet?.balance ?? 0;

    // Build the transaction data
    const trxData: Partial<IVendorTransaction> = {
      userTransactionType: "order_payment",
      transactionType: "credit",
      status: "successful",
      provider: "mock",
      paymentMethod: "wallet",
      paymentChannel: "wallet",
      amount,
      netAmount: amount,
      ownerId: outletId as any,
      currency,
      balanceBefore,
      description: "Mock payin - order_payment",
      meta: meta || {},
    };

    // Use inherited method to create transaction and update wallet
    return await this.initiateCreditTransaction(outletId, amount, trxData);
  }

  async postVendorPayout(transaction: IVendorTransaction) {
    try {
      const outlet = (await Outlet.findById(transaction.ownerId))!;
      const business = (await Business.findById(outlet.businessId))!;

      if (business?.onboardingFeePaid) {
        return;
      }

      const settings = (await Settings.findOne({}).select("vendor"))!;
      const onboardingFee = settings?.vendor?.onboardingFee?.value || 0;

      // Check if wallet balance is sufficient
      if (onboardingFee > 0 && outlet.wallet.balance >= onboardingFee) {
        await this.initiateDebitTransaction(outlet._id, onboardingFee, {
          description: "onboarding fee",
          userTransactionType: "onboarding_fee",
          status: "successful",
          currency: outlet.wallet?.currency || "NGN",
        });

        await Business.updateOne(
          { _id: business._id },
          { $set: { onboardingFeePaid: true } },
        );

        await Outlet.updateOne(
          { _id: outlet._id },
          { $set: { onboardingFeePaid: true } },
        );
      }
    } catch (error) {
      console.log("postVendorPayout error", error);
    }
  }
}

const OutletWalletService = new OutletWalletServiceImpl();
export default OutletWalletService;
