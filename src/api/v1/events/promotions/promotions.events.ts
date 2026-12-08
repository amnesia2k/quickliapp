// import { isDev } from "@/constants";
// import { addLoyaltyPoints, addReferralPoints } from "@/helpers/helper";
// import { IActivatedPromoCode } from "@/models/activatedPromoCode.model";
// import { IPromoCodes, RewardType } from "@/models/promocodes.model";
// import { IUser } from "@/models/user.model";
// import ActivatedPromoCodeService from "@/services/activatedpromocodes/activatedPromocodes.service";
// import PromotionService from "@/services/promotions/promotions.service";
// import { Wallet } from "@/services/users/walletExtended.service";
// import EventEmitter from "node:events";

// class PromotionEmitter extends EventEmitter {}

// const promotionEmitter = new PromotionEmitter();

// export enum PromotionEvents {
//   CONVERT_REFERRAL = "CONVERT_REFERRAL",
//   ON_ACTIVATE_PROMO = "ON_ACTIVATE_PROMO",
//   PROCESS_PENDING_PROMOTIONS = "PROCESS_PENDING_PROMOTIONS",
//   ADD_LOYALTY_POINTS = "ADD_LOYALTY_POINTS",
//   ADD_REFERRAL_POINTS = "ADD_REFERRAL_POINTS",
// }

// promotionEmitter.on(PromotionEvents.CONVERT_REFERRAL, async (userId) => {
//   await PromotionService.convertReferralPoint(userId);
// });

// promotionEmitter.on(
//   PromotionEvents.ON_ACTIVATE_PROMO,
//   async (promoDetails: {
//     userId: string;
//     promoCode: IPromoCodes;
//     activatedPromoCode: IActivatedPromoCode;
//   }) => {
//     const { promoCode } = promoDetails;
//     if (promoCode.rewardType === RewardType.CREDIT_WALLET) {
//       await ActivatedPromoCodeService.applyUserCreditWalletPromo(promoDetails);
//     }
//   },
// );

// promotionEmitter.on(
//   PromotionEvents.PROCESS_PENDING_PROMOTIONS,
//   async (promoDetails: { userId: string }) => {
//     await ActivatedPromoCodeService.applyPendingUserCreditWalletPromo(
//       promoDetails,
//     );
//   },
// );

// promotionEmitter.on(
//   PromotionEvents.ADD_LOYALTY_POINTS,
//   async (
//     user,
//     totalAmount,
//     title,
//     transactionId,
//     fromWallet: Wallet,
//     toWallet: Wallet,
//   ) => {
//     const primaryWallet = await user.getPrimaryWalletBalance();
//     const isPrimaryWalletTransaction =
//       primaryWallet?.currency?.toUpperCase() ===
//       fromWallet?.currency?.toUpperCase();

//     const isLocalTransfer =
//       fromWallet?.currency?.toUpperCase() === toWallet?.currency?.toUpperCase();

//     if (isDev) {
//       console.log({
//         primaryWallet,
//         fromWallet,
//         isPrimaryWalletTransaction,
//         isLocalTransfer,
//       });
//     }

//     if (isPrimaryWalletTransaction && !isLocalTransfer) {
//       await addLoyaltyPoints(
//         user,
//         totalAmount,
//         title,
//         transactionId,
//         fromWallet,
//       );
//     }
//   },
// );

// promotionEmitter.on(
//   PromotionEvents.ADD_REFERRAL_POINTS,
//   async (user: IUser, totalAmount, title, fromWallet: Wallet) => {
//     const primaryWallet = await user.getPrimaryWalletBalance();
//     const isPrimaryWalletTransaction =
//       primaryWallet?.currency?.toUpperCase() ===
//       fromWallet?.currency?.toUpperCase();

//     // console.log({ primaryWallet, fromWallet, isPrimaryWalletTransaction });

//     if (isPrimaryWalletTransaction) {
//       await addReferralPoints(user, totalAmount, title);
//       // console.log('DONE STEP1');
//       promotionEmitter.emit(PromotionEvents.CONVERT_REFERRAL, user._id);
//     }
//   },
// );

// export default promotionEmitter;
