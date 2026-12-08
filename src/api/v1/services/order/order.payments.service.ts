import moment from "moment";
import Checkout from "../../models/Checkout.model";
import Delivery from "../../models/Delivery.model";
import Driver from "../../models/Driver.model";
import DriverTransaction, {
  IDriverTransaction,
} from "../../models/DriverTransaction.model";
import Order, { IOrder } from "../../models/Order.model";
import Outlet from "../../models/Outlet.model";
import PlatformTransaction from "../../models/PlatformTransactions.model";
import Settings from "../../models/Settings.model";
import VendorTransaction, {
  IVendorTransaction,
} from "../../models/VendorTransaction.model";
import Vehicle from "../../models/Vehicle.model";
import OutletEarningsService from "../outlets/outlets.earnings.service";
import OutletWalletService from "../outlets/outlets.wallet.service";
import DriversWalletService from "../drivers/drivers.wallet.service";
import UserWalletService from "../users/userwallet.service";
import SettingsService from "../settings/settings.service";
import logger from "../../utils/logger/logger.util";
import {
  CustomError,
  getReference,
  getTimestamp,
  toFixedTrunc,
} from "../../utils";
import CacheManager from "../../services/cache/cache.manager";
import Transaction from "../../models/Transactions.model";

class OrderPaymentsServiceImpl {
  // oneMinute = 0.000011574074074074073;

  private payoutLock = 60 * 10;
  async processPayouts() {
    try {
      const lockKey = "payout:processing:lock";
      // Acquire 10-min lock (600s). NX = Only set if not exists.
      const acquired = await CacheManager.set(
        lockKey,
        "locked",
        "EX",
        this.payoutLock,
        "NX",
      );

      if (!acquired) {
        logger.info("Payout process already running. Skipping.");
        return;
      }

      logger.info("Pending Payout Started", getTimestamp());
      const settings = (await Settings.findOne({}))!;
      const pendingOutletPayoutTiming =
        settings?.vendor?.payoutSchedule?.pendingPayoutTiming || 1;
      const pendingRiderPayoutTiming =
        settings?.rider?.payoutSchedule?.pendingPayoutTiming || 1;

      const pendingOutletPayouts = await VendorTransaction.find({
        userTransactionType: "order_payment",
        transactionType: "credit",
        status: "pending",
        createdAt: {
          $lte: moment().subtract(pendingOutletPayoutTiming, "days").toDate(),
        },
        withheld: { $in: [false, null] },
      });

      const pendingRiderPayouts = await DriverTransaction.find({
        driverTransactionType: { $in: ["delivery_payment", "tip"] },
        transactionType: "credit",
        status: "pending",
        createdAt: {
          $lte: moment().subtract(pendingRiderPayoutTiming, "days").toDate(),
        },
        withheld: { $in: [false, null] },
      });

      logger.info(
        "found pending outlet payouts",
        pendingOutletPayouts.length,
        // pendingOutletPayouts,
      );

      logger.info(
        "found pending rider payouts",
        pendingRiderPayouts.length,
        // pendingRiderPayouts,
      );

      const approvedOutletPayouts =
        await this.approvePendingOutletPayouts(pendingOutletPayouts);

      logger.info(
        "approved pending outlet payouts",
        approvedOutletPayouts.length,
      );
      const approvedRiderPayouts =
        await this.approvePendingRiderPayouts(pendingRiderPayouts);
      logger.info(
        "approved pending rider payouts",
        approvedRiderPayouts.length,
      );
      logger.info("Pending Payout Ended!", getTimestamp());
    } catch (e) {
      logger.error("pending payout error", e);
    }
  }

  async initiatePendingPayout(order: IOrder) {
    try {
      if (order.transactionId) {
        // Ensure checkout processing logic is triggered
        await this.processServiceFee(order);
      }

      await this.payoutOutlet(order);
      if (order.deliveryType === "delivery") {
        await this.payoutRider(order);
      }
    } catch (e) {
      console.log("initiatePendingPayout error", e);
    }
  }

  async processServiceFee(order: IOrder) {
    if (!order.transactionId) return;

    const checkout = await Checkout.findOne({
      transactionId: order.transactionId,
    });

    if (!checkout || checkout.serviceFee.processed) return;

    const foundTrx = await Transaction.findById(checkout.transactionId).select(
      "paymentChannel paymentMethod",
    );

    await PlatformTransaction.create({
      userTransactionType: "user_servicefee",
      transactionType: "credit",
      amount: checkout.serviceFee.amount,
      netAmount: checkout.serviceFee.amount,
      currency: checkout.serviceFee.currency,
      grossSales: order.total, // Total value of the order
      vatOnServiceFee: checkout.estimate?.serviceFee?.vatAmount, // VAT on service fee
      status: "successful",
      provider: checkout.payment.provider,
      reference: checkout.transactionId?.toString(),
      paymentMethod: foundTrx?.paymentMethod, // Assuming online since it's from checkout
      paymentChannel: foundTrx?.paymentChannel, // Defaulting, or need to fetch from checkout meta/payment
      orderId: order._id,
      description: "Service Fee Collection",
      transactionId: checkout._id, // Link to Checkout
      transactionEntityType: "Checkout",
    });

    // record the discount applied if discount was applied... as a debit for the platform transaction.
    if (checkout.couponDiscount && checkout.couponDiscount > 0) {
      await PlatformTransaction.create({
        userTransactionType: "coupon_reward",
        transactionType: "debit",
        amount: checkout.couponDiscount,
        netAmount: checkout.couponDiscount,
        currency: checkout.serviceFee.currency,
        grossSales: order.total, // Total value of the order
        status: "successful",
        provider: checkout.payment.provider,
        reference: checkout.transactionId?.toString(),
        orderId: order._id,
        description: "Coupon Discount",
        transactionId: checkout._id, // Link to Checkout
        transactionEntityType: "Checkout",
      });
    }

    checkout.serviceFee.processed = true;
    await checkout.save();
  }

  async recordVendorPlatformTransaction(
    order: IOrder,
    transactionId: any,
    transaction: any,
  ) {
    const { vendor } = order.meta.payoutSummary;

    if (vendor && vendor.commission) {
      await PlatformTransaction.create({
        userTransactionType: "vendor_commission",
        transactionType: "credit",
        amount: vendor.commission.amount,
        netAmount: vendor.commission.amount,
        currency: "NGN", // Default or fetch
        grossSales: vendor.grossSales,
        grossProfit: vendor.vendorGrossProfit,
        vatOnProfit: vendor.vatOnVendorProfit,
        vatOnCommission: vendor.vatOnCommission,
        wht: vendor.commissionWht,
        status: "successful",
        orderId: order._id,
        description: "Vendor Commission",
        commission: vendor.commission,
        transactionId: transactionId,
        transactionEntityType: "VendorTransaction",
        reference: transaction?.reference || transactionId?.toString(),
      });
    }

    // Record Vendor Service Fee
    if (vendor && vendor.serviceFee && vendor.serviceFee > 0) {
      await PlatformTransaction.create({
        userTransactionType: "vendor_servicefee",
        transactionType: "credit",
        amount: vendor.serviceFee,
        netAmount: vendor.serviceFee,
        currency: "NGN",
        grossSales: vendor.grossSales,
        status: "successful",
        orderId: order._id,
        description: "Vendor Service Fee",
        transactionId: transactionId,
        transactionEntityType: "VendorTransaction",
      });
    }
  }

  async recordRiderPlatformTransaction(
    order: IOrder,
    transactionId: any,
    transaction: any,
  ) {
    const { rider } = order.meta.payoutSummary;

    if (rider && rider.commission) {
      await PlatformTransaction.create({
        userTransactionType: "rider_commission",
        transactionType: "credit",
        amount: rider.commission.amount,
        netAmount: rider.commission.amount,
        currency: "NGN",
        grossSales: rider.grossDeliveryFee,
        status: "successful",
        orderId: order._id,
        description: "Rider Commission",
        commission: rider.commission,
        transactionId: transactionId,
        transactionEntityType: "DriverTransaction",
        reference: transaction?.reference || transactionId?.toString(),
      });
    }
  }

  async payoutOutlet(order: IOrder) {
    const outlet = (await Outlet.findById(order.outletId))!;
    const { vendor } = order.meta.payoutSummary;

    // Default currency to NGN if not found on wallet
    const currency = outlet.wallet?.currency || "NGN";
    const balanceBefore = outlet.wallet?.balance ?? 0;
    const amount = vendor.payoutAmount;
    const reference = getReference();

    // Build the transaction data
    const trxData: Partial<IVendorTransaction> = {
      userTransactionType: "order_payment",
      transactionType: "credit",
      status: "pending",
      provider: "quickli",
      paymentMethod: "wallet",
      paymentChannel: "wallet",
      reference,
      amount,
      netAmount: amount,
      ownerId: order.outletId,
      currency,
      balanceBefore,
      description: "Order Payout",
      commission: vendor.commission,
      vatAmount: vendor.vatAmount,
      vatMode: vendor.vatMode,
      serviceFee: vendor?.serviceFee,
      vatOnCommission: vendor.vatOnCommission,
      commissionWht: vendor.commissionWht,
      orderId: order._id as any,
    };
    await VendorTransaction.create(trxData);

    return;
  }

  async payoutRider(order: IOrder) {
    const { rider } = order.meta.payoutSummary;

    if (order.deliveryId) {
      const delivery = (await Delivery.findById(order.deliveryId))!;
      const driver = (await Driver.findById(delivery.driverId))!;

      const currency = driver.wallet?.currency || "NGN";
      const balanceBefore = driver.wallet?.balance ?? 0;
      const amount = delivery.price;
      const reference = getReference();

      const trxData: Partial<IDriverTransaction> = {
        driverTransactionType: "delivery_payment",
        transactionType: "credit",
        status: "pending",
        provider: "quickli",
        paymentMethod: "wallet",
        paymentChannel: "wallet",
        reference,
        amount,
        netAmount: amount,
        driverId: driver._id,
        currency,
        balanceBefore,
        description: "Delivery Payout",
        commission: rider.commission,
        meta: { orderId: order._id }, // Link to Order for commission processing
      };

      const parantTransaction = await DriverTransaction.create(trxData);

      if (rider.riderTip) {
        const amount = rider.riderTip;
        await DriverTransaction.create({
          driverTransactionType: "tip",
          transactionType: "credit",
          status: "pending",
          provider: "quickli",
          paymentMethod: "wallet",
          paymentChannel: "wallet",
          reference: getReference(),
          amount,
          netAmount: amount,
          driverId: driver._id,
          currency,
          balanceBefore,
          description: `Tip for Delivery #${delivery._id}`,
          commission: rider.commission,
          parentTransactionId: parantTransaction._id,
          meta: { orderId: order._id },
        });
      }

      return;
    }
  }

  async approvePendingOutletPayouts(transactions: IVendorTransaction[]) {
    const results: any = [];

    for (const transaction of transactions) {
      const result = await OutletEarningsService.initiateCreditTransaction(
        transaction.ownerId,
        transaction.amount,
        {
          query: {
            _id: transaction._id,
          },
          status: "successful",
        },
      );

      // Record Vendor Commission
      if (transaction.orderId) {
        const order = await Order.findById(transaction.orderId);
        if (order) {
          await this.recordVendorPlatformTransaction(
            order,
            transaction._id,
            transaction,
          );
        }
      }

      // await directly — guaranteed to finish before next iteration
      await OutletWalletService.postVendorPayout(result.transaction);

      results.push(result);
    }

    return results;
  }

  async approvePendingRiderPayouts(transactions: IDriverTransaction[]) {
    return await Promise.all(
      transactions.map(async (transaction) => {
        const result = await DriversWalletService.initiateCreditTransaction(
          transaction.driverId,
          transaction.amount,
          {
            query: {
              _id: transaction._id,
            },
            status: "successful",
          },
        );

        // Record Rider Commission
        if (transaction.meta?.orderId) {
          const order = await Order.findById(transaction.meta.orderId);
          if (order) {
            await this.recordRiderPlatformTransaction(
              order,
              transaction._id,
              transaction,
            );
          }
        }
        return result;
      }),
    );
  }

  async processRiderCancellationPenalty(driver: any, orderId: string | any) {
    const settings = await SettingsService.getSettings();

    // Determine Vehicle Type
    let vehicleType = "motorcycle";

    if (driver.driverType === "walker") {
      vehicleType = "walker";
    } else {
      if (driver.vehicleType) {
        vehicleType = driver.vehicleType;
      } else {
        const vehicle = await Vehicle.findOne({
          driverId: driver._id,
          primary: true,
        });
        if (vehicle) {
          vehicleType = vehicle.vehicleType;
        }
      }
    }

    const riderSettings = settings.riders.find(
      (r: any) => r.vehicleType === vehicleType,
    );

    const penaltyAmount = riderSettings?.cancellationPenalty || 0;

    if (penaltyAmount <= 0) return;

    // 1. Debit Driver Wallet
    await DriversWalletService.initiateDebitTransaction(
      driver._id,
      penaltyAmount,
      {
        description: `Cancellation Penalty for Order #${orderId}`,
        driverTransactionType: "penalty_fee",
        status: "successful",
        provider: "quickli",
        paymentMethod: "wallet",
        paymentChannel: "wallet",
        currency: "NGN", // Default from settings
        meta: {
          orderId: orderId,
          reason: "Rider cancelled order",
        },
      },
    );

    // 2. Credit Platform (Cancellation Fee Revenue)
    await PlatformTransaction.create({
      userTransactionType: "rider_cancellation_fee",
      transactionType: "credit",
      amount: penaltyAmount,
      netAmount: penaltyAmount,
      currency: "NGN",
      grossSales: 0,
      status: "successful",
      orderId: orderId,
      description: `Cancellation Fee from Driver #${driver._id}`,
      transactionEntityType: "DriverTransaction",
    });
  }

  async processUserRefund(order: IOrder) {
    try {
      if (order.userRefunded) {
        logger.error("At refund order.userRefunded check", { order });
        return {};
      }
      if (!order.transactionId) {
        logger.error("At refund order.transactionId check", { order });
        return {};
      }

      const checkout = await Checkout.findOne({
        transactionId: order.transactionId,
      });

      if (!checkout) {
        logger.error("At refund checkout check", { order });
        return {};
      }

      // 1. Calculate Refund Amount for THIS order
      // (Items + Delivery) - Service Fee is SHARED
      const { vendor } = order.meta.payoutSummary;
      const delivery = checkout.estimate.deliveries.find(
        (d) => String(d.outletId) === String(order.outletId),
      );

      // Refund Calculation:
      // - Item Total (Gross Sales from Vendor Payout)
      // - Delivery Fee (Customer Payable from Delivery Estimate)
      let refundAmount =
        (vendor?.grossSales || 0) + (delivery?.customerPayable || 0);

      // 2. Check for Shared Service Fee Refund
      // If this is the ONLY order, or if ALL OTHER orders are canceled
      const allOrders = await Order.find({
        _id: { $in: checkout.orderIds },
      });

      const otherOrders = allOrders.filter(
        (o) => String(o._id) !== String(order._id),
      );
      const allOthersCanceled = otherOrders.every(
        (o) => o.status === "canceled",
      );

      if (allOthersCanceled || checkout.orderIds.length === 1) {
        // Refund Service Fee & Visible VAT on Service Fee (if any, though usually included in customerPayable of service fee)
        const serviceFee = checkout.estimate.checkoutSummary.serviceFee || 0;
        refundAmount += serviceFee;
      }

      if (refundAmount <= 0) {
        logger.error("At refund amount check", { refundAmount });
        return {};
      }

      refundAmount = toFixedTrunc(refundAmount, 2);

      // 3. Process Refund to User Wallet
      const { transaction } = await UserWalletService.initiateCreditTransaction(
        order.userId,
        refundAmount,
        {
          description: `Refund for Order #${order.orderId}`,
          userTransactionType: "refund",
          status: "successful",
          provider: "quickli",
          paymentMethod: "wallet",
          paymentChannel: "wallet",
          currency: "NGN",
          meta: {
            orderId: order._id,
            reason: "Order Canceled",
          },
        },
      );

      // 4. Mark Order as Refunded
      order.userRefunded = true;
      order.userRefundedAt = new Date();
      await order.save();

      return {
        order: order.toJSON(),
        transaction: transaction,
      };
    } catch (error) {
      logger.error("Failed to process user refund", error);
      throw error;
    }
  }
}

const OrderPaymentsService = new OrderPaymentsServiceImpl();
export default OrderPaymentsService;
