import { ObjectId } from "mongoose";
import User from "../../models/User.model";
import Transaction, { ITransaction } from "../../models/Transactions.model";
import { ITransactionAndQuery } from "../../models/Transactions.model";
import { CustomError, getReference } from "../../utils";
import PaystackService, {
  PAYSTACK_CUSTOMER_ON_BEHALF_EMAIL,
} from "../paystack/paystack.service";
import { PaymentEvents } from "../../constants/payments.constant";
import EstimateService from "../estimate/estimate.service";

class UserWalletServiceImpl {
  async debit(userId: ObjectId | string, amount: number) {
    const user = await User.findByIdAndUpdate(
      userId,
      {
        $inc: {
          "wallet.balance": -amount,
        },
      },
      {
        new: true,
      },
    ).select("wallet");

    if (!user) throw new CustomError("WALLET_NOT_FOUND", 406);
    return user.wallet;
  }

  async credit(userId: ObjectId | string, amount: number) {
    const user = await User.findByIdAndUpdate(
      userId,
      {
        $inc: {
          "wallet.balance": amount,
        },
      },
      {
        new: true,
      },
    ).select("wallet");

    if (!user) throw new CustomError("WALLET_NOT_FOUND", 406);
    return user.wallet;
  }

  async initiateDebitTransaction(
    userId: ObjectId | string,
    amount: number,
    trxData: Partial<ITransactionAndQuery>,
  ) {
    const wallet = await this.debit(userId, amount);

    let transaction: ITransaction;
    if (trxData?.query) {
      const query = trxData.query;
      delete trxData["query"];
      transaction = await Transaction.findOneAndUpdate(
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
      transaction = await Transaction.create({
        transactionType: "debit",
        amount,
        netAmount: amount,
        userId,
        balance: wallet.balance,
        paymentMethod: "wallet",
        ...trxData,
      });
    }

    return { wallet, transaction: transaction?.toJSON() as ITransaction };
  }

  async initiateCreditTransaction(
    userId: ObjectId | string,
    amount: number,
    trxData: Partial<ITransactionAndQuery>,
  ) {
    const wallet = await this.credit(userId, amount);

    let transaction: ITransaction;
    if (trxData?.query) {
      const query = trxData.query;
      delete trxData["query"];
      transaction = await Transaction.findOneAndUpdate(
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
      transaction = await Transaction.create({
        transactionType: "credit",
        amount,
        netAmount: amount,
        userId: userId,
        balance: wallet.balance,
        paymentMethod: "wallet",
        ...trxData,
      });
    }

    return { wallet, transaction: transaction?.toJSON() as ITransaction };
  }

  async getWallet(userId: ObjectId | string) {
    const user = await User.findById(userId).select("wallet");
    return user?.wallet ?? null;
  }

  async deposit(
    userId: string,
    { paymentChannel, cardId, amount }: TopUpWalletRequestDto,
  ): Promise<TopUpWalletResponseDto> {
    const user = await User.findById(userId);

    const reference = getReference();

    const totalAmount = await EstimateService.getPaymentGatewayFee(amount);

    const paymentSummary = {
      total: Number(amount.toFixed(0)),
    };

    const paymentMetadata = {
      userId: userId.toString(),
      paymentEvent: PaymentEvents.deposit,
      paymentSummary,
      custom_fields: [
        {
          display_name: "Invoice ID",
          variable_name: "invoice_id",
          value: reference,
        },
        {
          display_name: "User ID",
          variable_name: "user_id",
          value: userId,
        },
        {
          display_name: "Payment Event",
          variable_name: "payment_event",
          value: "user/deposit",
        },

        {
          display_name: "Total",
          variable_name: "total",
          value: totalAmount,
        },
      ],
    };

    const paymentLink = await PaystackService.transaction.initialize({
      amount: (totalAmount * 100).toFixed(),
      email: user?.email || PAYSTACK_CUSTOMER_ON_BEHALF_EMAIL,
      metadata: JSON.stringify(paymentMetadata),
      reference: reference,
      channels: [paymentChannel],
      callback_url: PaystackService.redirectUrl,
    });

    return {
      provider: "paystack",
      link: paymentLink.data!.authorization_url,
      reference: paymentLink.data!.reference,
      data: paymentLink.data,
      status: "pending",
    };
  }
}

// TopUpWalletRequestDto: for incoming top-up wallet requests
interface TopUpWalletRequestDto {
  amount: number;
  paymentChannel: "card" | "bank_transfer" | "bank" | "ussd";
  cardId?: string;
  // Optionally, allow client to specify a reference or email
  reference?: string;
  email?: string;
}

// TopUpWalletResponseDto: for outgoing response after initiating top-up
interface TopUpWalletResponseDto {
  provider: "paystack";
  link: string;
  reference: string;
  data: any;
  status: "pending" | "successful" | "failed";

  transaction?: ITransaction;
}

const UserWalletService = new UserWalletServiceImpl();
export default UserWalletService;
