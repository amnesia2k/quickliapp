import moment from "moment";
import { ObjectId } from "mongoose";
import Driver from "../../models/Driver.model";
import DriverTransaction, {
  IDriverTransaction,
  IDriverTransactionAndQuery,
} from "../../models/DriverTransaction.model";
import { CustomError, getReference, getFirstNameForEmail } from "../../utils";
import OtpService from "../otp/otp.service";
import emailEmitter, { EmailEvents } from "../../events/email/email.event";
import bankAccountService from "../bankaccount/bankaccount.service";
import PaystackService from "../paystack/paystack.service";
import { TransferInitiated } from "../paystack/paystack-sdk/transfer/interface";
import SettingsService from "../settings/settings.service";
import logger from "../../utils/logger/logger.util";

export class DriversWalletServiceImpl {
  async debit(driverId: ObjectId | string, amount: number) {
    const driver = await Driver.findByIdAndUpdate(
      driverId,
      {
        $inc: {
          "wallet.balance": -amount,
        },
      },
      {
        new: true,
      },
    ).select("wallet");

    if (!driver) throw new CustomError("WALLET_NOT_FOUND", 406);
    return driver.wallet;
  }

  async credit(driverId: ObjectId | string, amount: number) {
    const driver = await Driver.findByIdAndUpdate(
      driverId,
      {
        $inc: {
          "wallet.balance": amount,
        },
      },
      {
        new: true,
      },
    ).select("wallet");

    if (!driver) throw new CustomError("WALLET_NOT_FOUND", 406);
    return driver.wallet;
  }

  async initiateDebitTransaction(
    driverId: ObjectId | string,
    amount: number,
    trxData: Partial<IDriverTransactionAndQuery>,
  ) {
    const wallet = await this.debit(driverId, amount);

    let transaction: IDriverTransaction;
    if (trxData?.query) {
      const query = trxData.query;
      delete trxData["query"];
      transaction = await DriverTransaction.findOneAndUpdate(
        query,
        {
          transactionType: "debit",
          ...trxData,
        },
        {
          new: true,
          upsert: true,
        },
      );
    } else {
      transaction = await DriverTransaction.create({
        transactionType: "debit",
        amount,
        netAmount: amount,
        driverId,
        balance: wallet.balance,
        paymentMethod: "wallet",
        ...trxData,
      });
    }

    return { wallet, transaction: transaction?.toJSON() as IDriverTransaction };
  }

  async initiateCreditTransaction(
    driverId: ObjectId | string,
    amount: number,
    trxData: Partial<IDriverTransactionAndQuery>,
  ) {
    const wallet = await this.credit(driverId, amount);

    let transaction: IDriverTransaction;
    if (trxData?.query) {
      const query = trxData.query;
      delete trxData["query"];
      transaction = await DriverTransaction.findOneAndUpdate(
        query,
        {
          transactionType: "credit",
          ...trxData,
        },
        {
          new: true,
          upsert: true,
        },
      );
    } else {
      transaction = await DriverTransaction.create({
        transactionType: "credit",
        amount,
        netAmount: amount,
        driverId,
        balance: wallet.balance,
        paymentMethod: "wallet",
        ...trxData,
      });
    }

    return { wallet, transaction: transaction?.toJSON() as IDriverTransaction };
  }

  async getWallet(driverId: ObjectId | string) {
    const driver = await Driver.findById(driverId).select("wallet");
    return driver?.wallet ?? null;
  }

  async checkPayoutSchedule() {
    const settings = await SettingsService.getSettingsCached();
    const schedules = settings.rider.payoutSchedule;

    // Check if today is a valid withdrawal day (using Nigeria timezone - Africa/Lagos, UTC+1)
    const today = moment().utcOffset("+01:00").format("dddd").toLowerCase();
    const isValidDay = schedules.days.some(
      (day) => day.toLowerCase() === today,
    );

    if (!isValidDay) {
      throw new CustomError("Cannot process withdrawals at this moment", 400);
    }
  }

  async withdraw(
    driverId: ObjectId | string,
    payload: {
      amount: number;
      bankAccountId: string;
      otp: string;
    },
  ) {
    const { otp, amount, bankAccountId } = payload;
    const driver = (await Driver.findById(driverId))!;
    const { wallet } = driver;

    let bankAccount =
      await bankAccountService.getBankAccountById(bankAccountId);

    if (!bankAccount) {
      throw new CustomError("Bankaccount not found!", 404);
    }

    const isValidOtp = await OtpService.verifyOtp(otp, {
      email: driver.email,
      role: "driver/withdrawal",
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

      console.log("reponse", transfer);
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
        error.response?.data,
      );
    }

    const payment = transfer.data;
    const { status } = payment;

    if (status === "failed") {
      throw new CustomError(
        "Could Not make this Withdrawal Happen, Please try again Later",
        500,
      );
    }

    const successResponses = ["success"];

    // Use initiateDebitTransaction on Driver wallet for withdrawal
    const { transaction } = await this.initiateDebitTransaction(
      driver._id,
      amount,
      {
        reference,
        status: successResponses.includes(status)
          ? "successful"
          : (status as any),
        driverTransactionType: "withdrawal",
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
      },
    );

    return {
      transfer: payment,
      transaction,
    };
  }

  async requestWithdrawalOtp(
    driverId: ObjectId | string,
    { amount }: { amount: number },
  ) {
    const driver = (await Driver.findById(driverId))!;
    // check balance
    if (Number(amount) > driver.wallet.balance) {
      throw new CustomError("INSUFFICIENT_BALANCE", 406);
    }

    const email = driver.email;

    if (!email) {
      throw new CustomError(
        "Kindly add your email to this driver to Proceed",
        401,
      );
    }

    await this.checkPayoutSchedule();

    const emailOtp = await OtpService.generate({
      email,
      role: "driver/withdrawal",
      method: "email",
    });

    emailEmitter.emit(EmailEvents.SEND_DYNAMIC_EMAIL, {
      to: email,
      subject: "Verify your Email",
      template: "email_verification",
      context: {
        otp: emailOtp.code,
        firstName: getFirstNameForEmail(driver.fullname),
      },
    });

    return {
      requested: true,
    };
  }

  /**
   * Mock payin: credits the driver's wallet and creates an order_payment DriverTransaction.
   * This simulates a payment into the driver's wallet.
   * All required driver transaction fields should be filled.
   *
   * @param driverId - The driver's ObjectId or string ID
   * @param amount - Amount to credit
   * @param meta - Optional meta object to attach to the transaction
   * @returns updated wallet and transaction
   */
  async mockPayinOrderPayment(
    driverId: ObjectId | string,
    amount: number,
    meta?: any,
  ) {
    // Fetch the driver for balanceBefore and currency information
    const driver = await Driver.findById(driverId).select("wallet");
    if (!driver) throw new CustomError("Driver not found", 404);

    // Default currency to NGN if not found on wallet
    const currency = driver.wallet?.currency || "NGN";
    const balanceBefore = driver.wallet?.balance ?? 0;

    // Build the transaction data
    const trxData: Partial<IDriverTransaction> = {
      driverTransactionType: "delivery_payment",
      transactionType: "credit",
      status: "successful",
      provider: "mock",
      paymentMethod: "wallet",
      paymentChannel: "wallet",
      amount,
      netAmount: amount,
      driverId: driverId as any,
      currency,
      balanceBefore,
      description: "Mock payin - order_payment",
      meta: meta || {},
    };

    // Use initiateCreditTransaction on Driver wallet for mock credit
    return await this.initiateCreditTransaction(driverId, amount, trxData);
  }
}

const DriversWalletService = new DriversWalletServiceImpl();
export default DriversWalletService;
