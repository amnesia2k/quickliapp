import crypto from "node:crypto";
import {
  PaystackWebhookData,
  PaystackWebhookEvent,
  PaystackWebhookEvents,
  PaystackWebhookTransferData,
} from "../paystack/paystaack.types";
// import { writeFileSync } from "node:fs";
import { PaymentEvents } from "../../constants/payments.constant";
import Transaction from "../../models/Transactions.model";
import CardService from "../card/card.service";
import cartService from "../cart/cart.service";
import OrderService from "../order/order.service";
import UserService from "../users/user.service";
import UserWalletService from "../users/userwallet.service";
import { PAYSTACK_KEY } from "../paystack/paystack.service";
import BankAccount from "../../models/BankAccount.model";
import DriverTransaction from "../../models/DriverTransaction.model";
import DriversWalletService from "../drivers/drivers.wallet.service";
import VendorTransaction from "../../models/VendorTransaction.model";
import OutletWalletService from "../outlets/outlets.wallet.service";
import logger from "../../utils/logger/logger.util";
import { ActivatedCoupon } from "../../models/ActivatedCoupon.model";

const secret = PAYSTACK_KEY;

class PaymentServiceImpl {
  async paystackWebhook(body: PaystackWebhookEvent, signature: string) {
    const hash = crypto
      .createHmac("sha512", secret)
      .update(JSON.stringify(body))
      .digest("hex");
    if (hash == signature) {
      // Retrieve the request's body
      const { event, data } = body;

      logger.info("Paystack Webhook:", body);
      // writeFileSync(
      //   `file-${Math.random() * 91912}.json`,
      //   JSON.stringify(data),
      //   "utf-8",
      // );
      // // Do something with event

      switch (event) {
        case PaystackWebhookEvents.ChargeSuccess:
          await this.handleChargeSuccess(data);
          break;
        case PaystackWebhookEvents.TransferSuccess:
          await this.handleTransferSuccess(data);
          break;
        case PaystackWebhookEvents.TransferFailed:
          await this.handleTransferFailure(data);
          break;
        case PaystackWebhookEvents.TransferReversed:
          await this.handleTransferFailure(data);
          break;
        default:
          console.log("Unhandled Paystack Webhook", event, data);
          break;
      }
    }
  }

  async handleChargeSuccess(data: PaystackWebhookData) {
    const {
      amount,
      authorization,
      channel,
      metadata,
      currency,
      reference,
      customer,
    } = data;

    if (metadata?.paymentEvent === PaymentEvents.deposit) {
      const { userId, paymentSummary } = metadata;
      const user = await UserService.getById(userId);

      if (!user) {
        logger.info("User not found!");
        return; // break;
      }

      const transaction = await Transaction.findOne({ reference });
      if (!!transaction && transaction?.status === "successful") {
        logger.info("Duplicate Transactions", "ref", "reference");
        return; // break;
      }

      const creditData = await UserWalletService.initiateCreditTransaction(
        user!._id,
        Number(paymentSummary.total),
        {
          userTransactionType: "deposit",
          transactionType: "credit",
          amount: Number(paymentSummary.total),
          netAmount: Number(paymentSummary.total),
          currency: currency,
          balanceBefore: user.wallet?.balance || 0,
          // provider: "paystack",
          reference: data.reference,
          status: "successful",
          providerFee: data.fees,
          paymentChannel: data.channel,
          meta: data,
          description: "Wallet deposit via Paystack",
        },
      );

      // console.log({ creditData });
    }
    if (metadata?.paymentEvent === PaymentEvents.checkout) {
      const { userId, paymentSummary, carts } = metadata;
      const orderIds = carts.map((c) => c.orderId);

      const user = await UserService.getById(userId);

      const transaction = await Transaction.findOne({
        reference,
      });
      if (!!transaction && transaction?.status === "successful") {
        logger.info("Duplicate Transactions", "ref", "reference");
        return; // break;
      }

      const couponDiscount =
        metadata.estimate?.checkoutSummary?.couponDiscount || 0;
      const itemDiscount =
        metadata.estimate?.checkoutSummary?.itemDiscount || 0;
      const newTransaction = await Transaction.create({
        userId: user!._id,
        userTransactionType: "order_payment",
        transactionType: "debit",
        amount: Number(paymentSummary.total) + couponDiscount,
        netAmount: Number(paymentSummary.total),
        currency: currency,
        balanceBefore: user?.wallet?.balance || 0,
        balance: user?.wallet?.balance || 0,
        provider: "paystack",
        reference: data.reference,
        status: "successful",
        providerFee: data.fees,
        paymentChannel: data.channel,
        meta: data,
        description: "Order payment via Paystack",
        orderIds,
        couponDiscount: couponDiscount > 0 ? couponDiscount : undefined,
        itemDiscount: itemDiscount > 0 ? itemDiscount : undefined,
        appliedCoupons: metadata.appliedCouponIds?.length
          ? metadata.appliedCouponIds
          : undefined,
      });

      if (user) {
        await Promise.all(
          carts.map((cart) =>
            cartService.clearCart(userId, String(cart.outletId)),
          ),
        );
      } else {
        // setup customer information.
      }
      // process order

      await OrderService.createOrdersFromCarts({
        userId,
        carts,
        payment: {
          status: "successful",
          method: "online",
          channel: data.channel as any,
          amount: Number(paymentSummary.total),
          currency: currency,
        },
        deliveryType: metadata.deliveryType as any,
        dropoff: metadata.dropoff,
        transactionId: newTransaction._id as any,
        estimate: metadata.estimate,
        checkoutId: metadata.checkoutId,
      });

      try {
        // Pre-mark coupons as applied to prevent double-spend
        if (metadata.estimate.appliedCoupons?.length) {
          await ActivatedCoupon.updateMany(
            { _id: { $in: metadata.estimate.appliedCoupons } },
            { applied: true, appliedAt: new Date() },
          );
        }
      } catch (error) {
        logger.error("Error marking coupons as applied", error);
      }
    }

    // setup recurring payment for card
    if (
      metadata?.paymentEvent &&
      metadata.userId &&
      channel === "card" &&
      authorization?.reusable === true
      // && metadata?.saveCard === true // Only save if user requested
    ) {
      // create card
      await CardService.createCardFromRaw({
        userId: metadata.userId,
        email: customer?.email,
        ...authorization,
      });
    }

    return;
  }

  async handleTransferFailure(data: PaystackWebhookTransferData) {
    const {
      reference,
      status,
      recipient: { metadata },
    } = data;

    // const bankAccount = await BankAccount.findOne({
    //   paymentRecipientCode: recipient_code,
    // });
    // if (!bankAccount) {
    //   console.log("Bank account not found!");
    //   return;
    // }
    // bankAccount.ownerType.toLowerCase() === "rider"

    if (metadata?.paymentEvent === PaymentEvents.driverPayout) {
      const transaction = await DriverTransaction.findOne({
        reference,
      });

      if (!transaction) {
        return;
      }

      const userId = transaction.driverId;

      const failureStatuses = ["failed", "reversed"];
      if (failureStatuses.includes(transaction.status)) {
        return;
      }

      await DriversWalletService.initiateCreditTransaction(
        userId,
        transaction.amount,
        {
          status: status as any,
        },
      );
    } else if (metadata?.paymentEvent === PaymentEvents.outletPayout) {
      const transaction = await VendorTransaction.findOne({
        reference,
      });

      if (!transaction) {
        return;
      }

      const userId = transaction.ownerId;

      const failureStatuses = ["failed", "reversed"];
      if (failureStatuses.includes(transaction.status)) {
        return;
      }

      await OutletWalletService.initiateCreditTransaction(
        userId,
        transaction.amount,
        {
          status: status as any,
        },
      );
    }
  }

  async handleTransferSuccess(data: PaystackWebhookTransferData) {
    const {
      reference,
      status,
      recipient: { metadata },
    } = data;

    if (metadata?.paymentEvent === PaymentEvents.driverPayout) {
      const transaction = await DriverTransaction.findOne({
        reference,
      });

      // logger.info("found", transaction);
      if (!transaction) {
        return;
      }

      const successStatuses = ["success", "successful"];
      if (successStatuses.includes(transaction.status)) {
        logger.info("Transaction found Skipping!");
        return;
      }

      await transaction.updateOne({
        status: "successful",
      });
    } else if (metadata?.paymentEvent === PaymentEvents.outletPayout) {
      const transaction = await VendorTransaction.findOne({
        reference,
      });
      if (!transaction) {
        return;
      }

      const successStatuses = ["success", "successful"];
      if (successStatuses.includes(transaction.status)) {
        logger.info("Transaction found Skipping!");
        return;
      }

      await transaction.updateOne({
        status: "successful",
      });
    }
  }
}

const PaymentService = new PaymentServiceImpl();
export default PaymentService;
