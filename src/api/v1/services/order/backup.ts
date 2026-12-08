// import moment from "moment";
// import Checkout from "../../models/Checkout.model";
// import Delivery from "../../models/Delivery.model";
// import Driver from "../../models/Driver.model";
// import DriverTransaction, {
//   IDriverTransaction,
// } from "../../models/DriverTransaction.model";
// import { IOrder } from "../../models/Order.model";
// import Outlet from "../../models/Outlet.model";
// import PlatformTransaction from "../../models/PlatformTransactions.model";
// import Settings from "../../models/Settings.model";
// import VendorTransaction, {
//   IVendorTransaction,
// } from "../../models/VendorTransaction.model";
// import OutletEarningsService from "../outlets/outlets.earnings.service";
// import DriversWalletService from "../drivers/drivers.wallet.service";

// class OrderPaymentsServiceImpl {
//   async processPayouts() {
//     const settings = (await Settings.findOne({}))!;
//     const pendingOutletPayoutTiming =
//       settings.vendor.payoutSchedule.pendingPayoutTiming || 1;
//     const pendingRiderPayoutTiming =
//       settings.rider.payoutSchedule.pendingPayoutTiming || 1;

//     const pendingOutletPayouts = await VendorTransaction.find({
//       userTransactionType: "order_payment",
//       transactionType: "credit",
//       status: "pending",
//       createdAt: {
//         $lte: moment().subtract(pendingOutletPayoutTiming, "days").toDate(),
//       },
//     });

//     const pendingRiderPayouts = await DriverTransaction.find({
//       driverTransactionType: { $in: ["delivery_payment", "tip"] },
//       transactionType: "credit",
//       status: "pending",
//       createdAt: {
//         $lte: moment().subtract(pendingRiderPayoutTiming, "days").toDate(),
//       },
//     });

//     await this.approvePendingOutletPayouts(pendingOutletPayouts);
//     await this.approvePendingRiderPayouts(pendingRiderPayouts);
//   }

//   async initiatePendingPayout(order: IOrder) {
//     try {
//       await this.processServiceFee(order);
//       await this.processPlatformCommissions(order);

//       await this.payoutOutlet(order);
//       if (order.deliveryType === "delivery") {
//         await this.payoutRider(order);
//       }
//     } catch (e) {
//       console.log("initiatePendingPayout error", e);
//     }
//   }

//   async processServiceFee(order: IOrder) {
//     if (!order.transactionId) return;

//     const checkout = await Checkout.findOne({
//       transactionId: order.transactionId,
//     });

//     if (!checkout || checkout.serviceFee.processed) return;

//     await PlatformTransaction.create({
//       userTransactionType: "user_servicefee",
//       transactionType: "credit",
//       amount: checkout.serviceFee.amount,
//       netAmount: checkout.serviceFee.amount,
//       currency: checkout.serviceFee.currency,
//       grossSales: order.total, // Total value of the order
//       status: "successful",
//       provider: checkout.payment.provider,
//       reference: checkout.transactionId?.toString(),
//       paymentMethod: "online", // Assuming online since it's from checkout
//       paymentChannel: "card", // Defaulting, or need to fetch from checkout meta/payment
//       orderId: order._id,
//       description: "Service Fee Collection",
//     });

//     checkout.serviceFee.processed = true;
//     await checkout.save();
//   }

//   async processPlatformCommissions(order: IOrder) {
//     const { vendor, rider } = order.meta.payoutSummary;

//     // Process Vendor Commission
//     if (vendor && vendor.commission) {
//       await PlatformTransaction.create({
//         userTransactionType: "vendor_commission",
//         transactionType: "credit",
//         amount: vendor.commission.amount,
//         netAmount: vendor.commission.amount,
//         currency: "NGN", // Default or fetch from somewhere
//         grossSales: vendor.grossSales,
//         grossProfit: vendor.vendorGrossProfit,
//         vatOnProfit: vendor.vatOnVendorProfit,
//         wht: vendor.commissionWht,
//         status: "successful",
//         orderId: order._id,
//         description: "Vendor Commission",
//         commission: vendor.commission,
//       });
//     }

//     // Process Rider Commission
//     if (rider && rider.commission && order.deliveryType === "delivery") {
//       await PlatformTransaction.create({
//         userTransactionType: "rider_commission",
//         transactionType: "credit",
//         amount: rider.commission.amount,
//         netAmount: rider.commission.amount,
//         currency: "NGN",
//         grossSales: rider.grossDeliveryFee,
//         status: "successful",
//         orderId: order._id,
//         description: "Rider Commission",
//         commission: rider.commission,
//       });
//     }
//   }

//   async payoutOutlet(order: IOrder) {
//     const outlet = (await Outlet.findById(order.outletId))!;
//     const { vendor } = order.meta.payoutSummary;

//     // Default currency to NGN if not found on wallet
//     const currency = outlet.wallet?.currency || "NGN";
//     const balanceBefore = outlet.wallet?.balance ?? 0;
//     const amount = vendor.payoutAmount;

//     // Build the transaction data
//     const trxData: Partial<IVendorTransaction> = {
//       userTransactionType: "order_payment",
//       transactionType: "credit",
//       status: "pending",
//       provider: "quickli",
//       paymentMethod: "wallet",
//       paymentChannel: "wallet",
//       amount,
//       netAmount: amount,
//       ownerId: order.outletId,
//       currency,
//       balanceBefore,
//       description: "Order Payout",
//       commission: vendor.commission,
//       vatAmount: vendor.vatAmount,
//       vatMode: vendor.vatMode,
//       orderId: order._id as any,
//       // meta: meta || {},
//     };
//     await VendorTransaction.create(trxData);

//     return;
//   }

//   async payoutRider(order: IOrder) {
//     const { rider } = order.meta.payoutSummary;

//     if (order.deliveryId) {
//       const delivery = (await Delivery.findById(order.deliveryId))!;
//       const driver = (await Driver.findById(delivery.driverId))!;

//       const currency = driver.wallet?.currency || "NGN";
//       const balanceBefore = driver.wallet?.balance ?? 0;
//       const amount = delivery.price;

//       const trxData: Partial<IDriverTransaction> = {
//         driverTransactionType: "delivery_payment",
//         transactionType: "credit",
//         status: "pending",
//         provider: "quickli",
//         paymentMethod: "wallet",
//         paymentChannel: "wallet",
//         amount,
//         netAmount: amount,
//         driverId: driver._id,
//         currency,
//         balanceBefore,
//         description: "Delivery Payout",
//         commission: rider.commission,
//       };

//       const parantTransaction = await DriverTransaction.create(trxData);

//       if (rider.riderTip) {
//         const amount = rider.riderTip;
//         await DriverTransaction.create({
//           driverTransactionType: "tip",
//           transactionType: "credit",
//           status: "pending",
//           provider: "quickli",
//           paymentMethod: "wallet",
//           paymentChannel: "wallet",
//           amount,
//           netAmount: amount,
//           driverId: driver._id,
//           currency,
//           balanceBefore,
//           description: `Tip for Delivery #${delivery._id}`,
//           commission: rider.commission,
//           parentTransactionId: parantTransaction._id,
//         });
//       }

//       return;
//     }
//   }

//   async approvePendingOutletPayouts(transactions: IVendorTransaction[]) {
//     return await Promise.allSettled(
//       transactions.map((transaction) => {
//         return OutletEarningsService.initiateCreditTransaction(
//           transaction.ownerId,
//           transaction.amount,
//           {
//             query: {
//               _id: transaction._id,
//             },
//           },
//         );
//       }),
//     );
//   }

//   async approvePendingRiderPayouts(transactions: IDriverTransaction[]) {
//     return await Promise.allSettled(
//       transactions.map((transaction) => {
//         return DriversWalletService.initiateCreditTransaction(
//           transaction.driverId,
//           transaction.amount,
//           {
//             query: {
//               _id: transaction._id,
//             },
//           },
//         );
//       }),
//     );
//   }
// }

// const OrderPaymentsService = new OrderPaymentsServiceImpl();
// export default OrderPaymentsService;
