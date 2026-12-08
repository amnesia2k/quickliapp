// import ActivatedPromoCode, {
//   IActivatedPromoCode,
// } from "@/models/activatedPromoCode.model";
// import { IPromoCodes, RewardType } from "@/models/promocodes.model";
// import PromoCodeService from "../promocodes/promocodes.service";
// import { CustomError, sanitizeForm, toFixedTruncString } from "@/utils";
// import promotionEmitter, {
//   PromotionEvents,
// } from "@/events/promotions/promotions.events";
// import User, { IUser } from "@/models/user.model";
// import Transaction from "@/models/transaction.model";
// import mongoose from "mongoose";
// import WalletExtenedService from "../users/walletExtended.service";
// import notificationEmitter, {
//   NotificationEvents,
// } from "@/events/notifications/notifications.events";
// const { ObjectId } = require("mongodb");

// class ActivatedPromoCodeServiceImpl {
//   // Initialize schema for the activated promo code
//   getInitialSchema = (data: Partial<IActivatedPromoCode>) =>
//     ({
//       promoCodeId: data.promoCodeId ?? "",
//       code: data.code ?? "",
//       rewardType: data.rewardType ?? RewardType.CREDIT_WALLET,
//       value: data.value ?? "",
//       userId: data.userId ?? "",
//       applied: data.applied ?? false,
//       ...data,
//     }) as IActivatedPromoCode;

//   // Create a new activated promo code
//   async createActivatedPromoCode(
//     userId: string,
//     promoCodeCode: string,
//     applyNow: boolean = true,
//   ): Promise<IActivatedPromoCode> {
//     promoCodeCode = promoCodeCode.toLowerCase();
//     const promoCode = await PromoCodeService.getPromoCodeByCode(promoCodeCode);
//     if (!promoCode) {
//       throw new CustomError("Promo Code not found!", 404);
//     }

//     const promoCodeId = promoCode._id;
//     const startDate = new Date(promoCode.startDate);
//     const validUntil = new Date(promoCode.endDate);
//     const currentDate = new Date();

//     // Check if the promotion is inactive or out of date range
//     if (
//       !promoCode.isActive ||
//       currentDate < startDate ||
//       currentDate > validUntil
//     ) {
//       throw new CustomError("This Promotion is not Active!", 403);
//     }

//     // VALIDATE
//     const user = (await User.findById(userId))!;
//     const verifiedAt = new Date(user.verifiedAt ?? user.createdAt);

//     const targetCheck = verifiedAt > startDate && verifiedAt < currentDate;
//     if (promoCode.target === "new" && !targetCheck) {
//       throw new CustomError("This Promotion is not for Existing Users", 403);
//     } else if (promoCode.target === "existing" && targetCheck) {
//       throw new CustomError("This Promotion is not for new Users", 403);
//     }

//     // Check if the promo code is still available for activation
//     if (promoCode.currentUsage >= promoCode.maxUsageLimit) {
//       throw new CustomError(
//         "This promo code has reached the maximum usage limit.",
//         403,
//       );
//     }

//     // Check if the user has already activated this promo code
//     const userActivatedPromo = await this.getUserPromoCode(userId, promoCodeId);
//     if (userActivatedPromo) {
//       throw new CustomError("You have already used this promo code.", 403);
//     }

//     // Prepare the activated promo code schema
//     const activatedPromoCode = this.getInitialSchema({
//       promoCodeId: promoCodeId,
//       userId: userId,
//       code: promoCode.code,
//       rewardType: promoCode.rewardType,
//       value: promoCode.value,
//       applied: false,
//     });

//     try {
//       await this.checkEligibility(user, promoCode);
//     } catch (e) {
//       applyNow = false;
//     }

//     const newActivatedPromoCode =
//       await ActivatedPromoCode.create(activatedPromoCode);
//     await newActivatedPromoCode.save();

//     // Increment current usage
//     await PromoCodeService.incrementUsage(promoCodeId);

//     if (applyNow)
//       promotionEmitter.emit(PromotionEvents.ON_ACTIVATE_PROMO, {
//         userId,
//         promoCode,
//         activatedPromoCode: newActivatedPromoCode,
//       });

//     return newActivatedPromoCode;
//   }

//   async checkEligibility(user: Partial<IUser>, promoCode: IPromoCodes) {
//     const startDate = new Date(promoCode.startDate);
//     const validUntil = new Date(promoCode.endDate);
//     const currentDate = new Date();

//     // Check if the promotion is inactive or out of date range
//     if (
//       !promoCode.isActive ||
//       currentDate < startDate ||
//       currentDate > validUntil
//     ) {
//       throw new CustomError("This Promotion is not Active!", 403);
//     }

//     // Check wallet eligibility if the reward type is CREDIT_WALLET
//     if (promoCode.rewardType === "CREDIT_WALLET") {
//       const minTransactionAmount = promoCode.minTransactionAmount ?? 0;
//       const { currentTransactionAmount, isVerified } =
//         await this.fetchEligibityRequirements(user._id);

//       if (
//         !user ||
//         currentTransactionAmount < minTransactionAmount ||
//         !isVerified
//       ) {
//         throw new CustomError(
//           "You are not Eligible to Activate this Promotion!",
//           403,
//         );
//       }
//     }

//     return promoCode;
//   }

//   async checkEligibilityNonUser(user: Partial<IUser>, promoCode: IPromoCodes) {
//     const startDate = new Date(promoCode.startDate);
//     const validUntil = new Date(promoCode.endDate);
//     const currentDate = new Date();

//     // Check if the promotion is inactive or out of date range
//     if (
//       !promoCode.isActive ||
//       currentDate < startDate ||
//       currentDate > validUntil
//     ) {
//       throw new CustomError("This Promotion is not Active!", 403);
//     }

//     // Check wallet eligibility if the reward type is CREDIT_WALLET
//     if (promoCode.rewardType === "CREDIT_WALLET") {
//       const minTransactionAmount = promoCode.minTransactionAmount ?? 0;
//       const currentTransactionAmount = 0;
//       if (!user || currentTransactionAmount < minTransactionAmount) {
//         throw new CustomError(
//           "You are not Eligible to Activate this Promotion!",
//           403,
//         );
//       }
//     }

//     return promoCode;
//   }

//   // Retrieve all activated promo codes for a user
//   async getAllActivatedPromoCodes(
//     userId: string,
//   ): Promise<IActivatedPromoCode[]> {
//     return await ActivatedPromoCode.find({ userId });
//   }

//   // Retrieve a specific promo code activation for a user
//   async getUserPromoCode(
//     userId: string,
//     promoCodeId: string,
//   ): Promise<IActivatedPromoCode | null> {
//     return await ActivatedPromoCode.findOne({ userId, promoCodeId });
//   }

//   // Update an activated promo code (e.g., decrement remaining rides)
//   async updateActivatedPromoCode(
//     id: string,
//     updatedData: Partial<IActivatedPromoCode>,
//   ): Promise<IActivatedPromoCode | null> {
//     const sanitizedData = sanitizeForm(updatedData);
//     return await ActivatedPromoCode.findByIdAndUpdate(id, sanitizedData, {
//       new: true,
//     });
//   }

//   // Get an activated promo code by its ID
//   async getActivatedPromoCodeById(
//     id: string,
//   ): Promise<IActivatedPromoCode | null> {
//     return await ActivatedPromoCode.findById(id);
//   }

//   // Increment the overall usage of a promo code when a ride is requested
//   async incrementPromoCodeUsage(promoCodeId: string): Promise<void> {
//     const promoCode = await PromoCodeService.getPromoCodeById(promoCodeId);
//     if (!promoCode) {
//       throw new Error("Promo code not found");
//     }
//     if (promoCode.currentUsage >= promoCode.maxUsageLimit) {
//       throw new Error("This promo code has reached its usage limit.");
//     }

//     await PromoCodeService.updatePromoCode(promoCodeId, {
//       currentUsage: promoCode.currentUsage + 1,
//     });
//   }

//   async getActivatedPromoCodesByUserId(
//     id: string,
//   ): Promise<IActivatedPromoCode[]> {
//     return await ActivatedPromoCode.find({ userId: id, applied: false });
//   }

//   async validatePromoCode(promoCode: string) {
//     return await PromoCodeService.getPromoCodeByCode(promoCode);
//   }

//   // NOTE: WHEN ADDING NEW PROMO FEATURE TO SUPPORT OTHER CURRENCIES MAKE SURE TO UPDATE WALLET BALANCE logic in the method
//   async applyUserCreditWalletPromo({
//     userId,
//     promoCode,
//     activatedPromoCode,
//   }: {
//     userId: string;
//     promoCode: IPromoCodes;
//     activatedPromoCode: IActivatedPromoCode;
//   }) {
//     // const user1 = (await User.findById(userId))?.walletAmount;
//     const user = await this.createPayment(
//       userId,
//       parseFloat(promoCode.value),
//       promoCode._id,
//     );
//     const { currency } =
//       await WalletExtenedService.getPrimaryWalletBalance(userId);

//     notificationEmitter.emit(NotificationEvents.SEND_NOTIFICATION, {
//       user,
//       title: "Promotion Applied",
//       body: `You have received $${toFixedTruncString(parseFloat(promoCode.value), 2)} ${currency} into your wallet from Migrapay.`,
//     });

//     return await ActivatedPromoCode.findByIdAndUpdate(activatedPromoCode._id, {
//       applied: true,
//     });

//     // console.log(user1, user?.walletAmount, activatedPromoCode._id);
//   }

//   async applyPendingUserCreditWalletPromo({ userId }: { userId: string }) {
//     const activatedPromoCodes = await ActivatedPromoCode.find({
//       userId,
//       applied: false,
//     });
//     const user = await User.findById(userId);

//     if (!user) return;

//     await Promise.all(
//       activatedPromoCodes.map(async (promo) => {
//         const { promoCodeId } = promo;

//         const promoCode = await PromoCodeService.getPromoCodeById(promoCodeId);
//         if (!promoCode) return;

//         let applyNow = true;
//         try {
//           await this.checkEligibility(user, promoCode);
//         } catch (e) {
//           // stop here...
//           applyNow = false;
//         }

//         if (!applyNow) return;

//         if (promoCode.rewardType === RewardType.CREDIT_WALLET) {
//           const user = await this.createPayment(
//             userId,
//             parseFloat(promoCode.value),
//             promoCode._id,
//           );

//           const { currency } =
//             await WalletExtenedService.getPrimaryWalletBalance(userId);

//           notificationEmitter.emit(NotificationEvents.SEND_NOTIFICATION, {
//             user,
//             title: "Promotion Applied",
//             body: `You have received $${toFixedTruncString(parseFloat(promoCode.value), 2)} ${currency} into your wallet from Migrapay.`,
//           });

//           return await ActivatedPromoCode.findByIdAndUpdate(
//             promo._id,
//             {
//               applied: true,
//             },
//             {
//               new: true,
//             },
//           );
//         }
//       }),
//     );
//   }

//   async fetchEligibityRequirements(userId: string) {
//     const result = await Transaction.aggregate([
//       {
//         $match: {
//           senderId: new mongoose.Types.ObjectId(userId),
//           transactionType: "debit",
//           status: { $in: ["successful", "processing"] }, // Count only valid transactions
//         },
//       },
//       {
//         $group: {
//           _id: "$senderId",
//           totalSent: { $sum: "$amount" },
//         },
//       },
//     ]);
//     const currentTransactionAmount =
//       result.length > 0 ? result[0].totalSent : 0;

//     const user = await User.findById(userId);
//     const isVerified = user!.isVerified;

//     return { currentTransactionAmount, isVerified };
//   }

//   async createPayment(
//     userId: string,
//     totalAmount: number | string,
//     promoCodeId: string,
//     others: Partial<IUser> = {},
//   ) {
//     const user = await User.findByIdAndUpdate(
//       userId,
//       { ...others },
//       { new: true },
//     );

//     // await Transaction.create({
//     //   transactionType: 'credit',
//     //   userTransactionType: 'promotion',
//     //   amount: totalAmount,
//     //   senderId: null,
//     //   receiverId: userId,
//     //   currency: process.env.CURRENCY_TYPE,
//     //   netAmount: totalAmount,
//     //   balance: user?.walletAmount,
//     //   promoCodeId,
//     // });

//     totalAmount = Number(totalAmount);
//     const { currency, country } =
//       await WalletExtenedService.getPrimaryWalletBalance(userId);

//     await WalletExtenedService.initiateCreditTransaction(
//       userId,
//       { currency: currency!, country: country! },
//       totalAmount,
//       {
//         transactionType: "credit",
//         userTransactionType: "promotion",
//         amount: totalAmount,
//         senderId: null as any,
//         receiverId: userId as any,
//         // currency: process.env.CURRENCY_TYPE,
//         netAmount: totalAmount,
//         promoCodeId: promoCodeId as any,
//       },
//     );

//     return user;
//   }
// }

// const ActivatedPromoCodeService = new ActivatedPromoCodeServiceImpl();
// export default ActivatedPromoCodeService;
