import { body } from "express-validator";
import { checkErrors } from ".";
import { allowedPayoutDays } from "../../models/Settings.model";

export const validateUpdateSettings = [
  // --- TAX ---
  body("tax").optional().isObject().withMessage("tax must be an object"),
  body("tax.vatRate")
    .optional({ nullable: true })
    .isNumeric()
    .withMessage("vatRate must be a number"),
  body("tax.whtRate")
    .optional({ nullable: true })
    .isNumeric()
    .withMessage("whtRate must be a number"),

  // --- CUSTOMER ---
  body("customer")
    .optional()
    .isObject()
    .withMessage("customer must be an object"),

  // Customer: Service Fee
  body("customer.serviceFee")
    .optional()
    .isObject()
    .withMessage("customer.serviceFee must be an object"),
  body("customer.serviceFee.serviceFeeType")
    .optional({ nullable: true })
    .isIn(["percentage", "flat"])
    .withMessage("serviceFeeType must be 'percentage' or 'flat'"),
  body("customer.serviceFee.value")
    .optional({ nullable: true })
    .isNumeric()
    .withMessage("serviceFee.value must be a number"),
  body("customer.serviceFee.cap")
    .optional({ nullable: true })
    .isNumeric()
    .withMessage("serviceFee.cap must be a number"),

  // Customer: Delivery Fees (Array)
  body("customer.deliveryFees")
    .optional()
    .isArray()
    .withMessage("customer.deliveryFees must be an array"),
  body("customer.deliveryFees.*.vehicleType")
    .optional({ nullable: true })
    .isIn(["motorcycle", "bicycle", "walker"])
    .withMessage("vehicleType must be 'motorcycle', 'bicycle', or 'walker'"),
  body("customer.deliveryFees.*.baseFee")
    .optional({ nullable: true })
    .isNumeric()
    .withMessage("baseFee must be a number"),
  body("customer.deliveryFees.*.perKmFee")
    .optional({ nullable: true })
    .isNumeric()
    .withMessage("perKmFee must be a number"),
  body("customer.deliveryFees.*.maxDistanceKm")
    .optional({ nullable: true })
    .isNumeric()
    .withMessage("maxDistanceKm must be a number"),

  // --- VENDOR ---
  body("vendor").optional().isObject().withMessage("vendor must be an object"),

  // Vendor: Commission
  body("vendor.commission")
    .optional()
    .isObject()
    .withMessage("vendor.commission must be an object"),
  body("vendor.commission.commissionType")
    .optional({ nullable: true })
    .isIn(["percentage", "flat"])
    .withMessage("commissionType must be 'percentage' or 'flat'"),
  body("vendor.commission.value")
    .optional({ nullable: true })
    .isNumeric()
    .withMessage("commission.value must be a number"),

  // Vendor: Onboarding Fee
  body("vendor.onboardingFee")
    .optional()
    .isObject()
    .withMessage("vendor.onboardingFee must be an object"),
  body("vendor.onboardingFee.value")
    .optional({ nullable: true })
    .isNumeric()
    .withMessage("onboardingFee.value must be a number"),

  // Vendor: Payout Schedule
  body("vendor.payoutSchedule")
    .optional()
    .isObject()
    .withMessage("vendor.payoutSchedule must be an object"),
  body("vendor.payoutSchedule.days")
    .optional()
    .isArray()
    .withMessage("payoutSchedule.days must be an array"),
  body("vendor.payoutSchedule.days.*")
    .isIn(allowedPayoutDays)
    .withMessage("days must be 'monday', 'wednesday', or 'friday'"),
  body("vendor.payoutSchedule.time")
    .optional({ nullable: true })
    .isString()
    .withMessage("payoutSchedule.time must be a string"),

  // --- RIDERS (Array) ---
  body("riders").optional().isArray().withMessage("riders must be an array"),
  body("riders.*.vehicleType")
    .optional({ nullable: true })
    .isIn(["motorcycle", "bicycle", "walker"])
    .withMessage("vehicleType must be 'motorcycle', 'bicycle', or 'walker'"),

  // Riders: Commission
  body("riders.*.commission")
    .optional()
    .isObject()
    .withMessage("riders commission must be an object"),
  body("riders.*.commission.commissionType")
    .optional({ nullable: true })
    .isIn(["percentage", "flat"])
    .withMessage("commissionType must be 'percentage' or 'flat'"),
  body("riders.*.commission.value")
    .optional({ nullable: true })
    .isNumeric()
    .withMessage("commission value must be a number"),

  body("riders.*.perKmFee")
    .optional({ nullable: true })
    .isNumeric()
    .withMessage("perKmFee must be a number"),
  body("riders.*.surgeMultiplier")
    .optional({ nullable: true })
    .isNumeric()
    .withMessage("surgeMultiplier must be a number"),
  body("riders.*.cancellationPenalty")
    .optional({ nullable: true })
    .isNumeric()
    .withMessage("cancellationPenalty must be a number"),

  // Riders: Deductions
  body("riders.*.deductions")
    .optional()
    .isObject()
    .withMessage("riders deductions must be an object"),
  body("riders.*.deductions.hmo")
    .optional({ nullable: true })
    .isNumeric()
    .withMessage("deductions.hmo must be a number"),
  body("riders.*.deductions.penaltiesEnabled")
    .optional({ nullable: true })
    .isBoolean()
    .withMessage("deductions.penaltiesEnabled must be a boolean"),

  // Riders: Payout Schedule
  body("riders.*.payoutSchedule")
    .optional()
    .isObject()
    .withMessage("riders payoutSchedule must be an object"),
  body("riders.*.payoutSchedule.days")
    .optional()
    .isArray()
    .withMessage("payoutSchedule.days must be an array"),
  body("riders.*.payoutSchedule.days.*")
    .isIn(allowedPayoutDays)
    .withMessage("days must be 'monday', 'wednesday', or 'friday'"),
  body("riders.*.payoutSchedule.time")
    .optional({ nullable: true })
    .isString()
    .withMessage("payoutSchedule.time must be a string"),

  // --- PLATFORM ---
  body("platform")
    .optional()
    .isObject()
    .withMessage("platform must be an object"),

  // Platform: Payment Gateway
  body("platform.paymentGateway")
    .optional()
    .isObject()
    .withMessage("platform.paymentGateway must be an object"),
  body("platform.paymentGateway.percentage")
    .optional({ nullable: true })
    .isNumeric()
    .withMessage("paymentGateway.percentage must be a number"),
  body("platform.paymentGateway.additionalFlatFee")
    .optional({ nullable: true })
    .isNumeric()
    .withMessage("paymentGateway.additionalFlatFee must be a number"),
  body("platform.paymentGateway.cap")
    .optional({ nullable: true })
    .isNumeric()
    .withMessage("paymentGateway.cap must be a number"),

  // Platform: Surge Enabled
  body("platform.surgeEnabled")
    .optional({ nullable: true })
    .isBoolean()
    .withMessage("surgeEnabled must be a boolean"),

  checkErrors,
];

export const validateUpdateGeneralSettings = [
  body("name").optional().isString().withMessage("name must be a string"),
  body("email")
    .optional()
    .isEmail()
    .withMessage("email must be a valid email address"),
  body("timezone")
    .optional()
    .isString()
    .withMessage("timezone must be a string"),
  body("currency")
    .optional()
    .isString()
    .withMessage("currency must be a string"),
  body("defaultOrderRadius")
    .optional()
    .isNumeric()
    .withMessage("defaultOrderRadius must be a number"),
  body("logoUrl").optional().isString().withMessage("logoUrl must be a string"),
  checkErrors,
];

const promotionRewardTypes = ["CREDIT_WALLET", "ORDER_DISCOUNT", null];
const promotionRewardEvents = [
  "ORDER.COMPLETED",
  "DELIVERY.COMPLETED",
  "SIGNUP",
  null,
];

export const validateUpdatePromotionSettings = [
  body("customers")
    .optional()
    .isObject()
    .withMessage("customers must be an object"),
  body("riders").optional().isObject().withMessage("riders must be an object"),
  body("vendors")
    .optional()
    .isObject()
    .withMessage("vendors must be an object"),
  body("pointRate")
    .optional({ nullable: true })
    .isNumeric()
    .withMessage("pointRate must be a number"),
  body("minThresholdValueToRedeemPoint")
    .optional({ nullable: true })
    .isNumeric()
    .withMessage("minThresholdValueToRedeemPoint must be a number"),

  body("customers.referrer.reward")
    .optional()
    .isObject()
    .withMessage("customers.referrer.reward must be an object"),
  body("customers.referrer.reward.amount")
    .optional({ nullable: true })
    .isNumeric()
    .withMessage("customers.referrer.reward.amount must be a number"),
  body("customers.referrer.reward.type")
    .optional({ nullable: true })
    .isIn(promotionRewardTypes)
    .withMessage(
      "customers.referrer.reward.type must be CREDIT_WALLET, ORDER_DISCOUNT, or null",
    ),
  body("customers.referrer.reward.event")
    .optional({ nullable: true })
    .isIn(promotionRewardEvents)
    .withMessage(
      "customers.referrer.reward.event must be ORDER.COMPLETED, DELIVERY.COMPLETED, SIGNUP, or null",
    ),
  body("customers.referrer.reward.enabled")
    .optional({ nullable: true })
    .isBoolean()
    .withMessage("customers.referrer.reward.enabled must be a boolean"),
  body("customers.referrer.passiveReward")
    .optional()
    .isObject()
    .withMessage("customers.referrer.passiveReward must be an object"),
  body("customers.referrer.passiveReward.amount")
    .optional({ nullable: true })
    .isNumeric()
    .withMessage("customers.referrer.passiveReward.amount must be a number"),
  body("customers.referrer.passiveReward.type")
    .optional({ nullable: true })
    .isIn(promotionRewardTypes)
    .withMessage(
      "customers.referrer.passiveReward.type must be CREDIT_WALLET, ORDER_DISCOUNT, or null",
    ),
  body("customers.referrer.passiveReward.event")
    .optional({ nullable: true })
    .isIn(promotionRewardEvents)
    .withMessage(
      "customers.referrer.passiveReward.event must be ORDER.COMPLETED, DELIVERY.COMPLETED, SIGNUP, or null",
    ),
  body("customers.referrer.passiveReward.enabled")
    .optional({ nullable: true })
    .isBoolean()
    .withMessage("customers.referrer.passiveReward.enabled must be a boolean"),
  body("customers.referrer.passiveReward.duration")
    .optional({ nullable: true })
    .isNumeric()
    .withMessage("customers.referrer.passiveReward.duration must be a number"),
  body("customers.referrer.passiveReward.threshold")
    .optional({ nullable: true })
    .isNumeric()
    .withMessage("customers.referrer.passiveReward.threshold must be a number"),
  body("customers.referee.reward")
    .optional()
    .isObject()
    .withMessage("customers.referee.reward must be an object"),
  body("customers.referee.reward.amount")
    .optional({ nullable: true })
    .isNumeric()
    .withMessage("customers.referee.reward.amount must be a number"),
  body("customers.referee.reward.type")
    .optional({ nullable: true })
    .isIn(promotionRewardTypes)
    .withMessage(
      "customers.referee.reward.type must be CREDIT_WALLET, ORDER_DISCOUNT, or null",
    ),
  body("customers.referee.reward.event")
    .optional({ nullable: true })
    .isIn(promotionRewardEvents)
    .withMessage(
      "customers.referee.reward.event must be ORDER.COMPLETED, DELIVERY.COMPLETED, SIGNUP, or null",
    ),
  body("customers.referee.reward.enabled")
    .optional({ nullable: true })
    .isBoolean()
    .withMessage("customers.referee.reward.enabled must be a boolean"),

  body("riders.referrer.reward")
    .optional()
    .isObject()
    .withMessage("riders.referrer.reward must be an object"),
  body("riders.referrer.reward.amount")
    .optional({ nullable: true })
    .isNumeric()
    .withMessage("riders.referrer.reward.amount must be a number"),
  body("riders.referrer.reward.type")
    .optional({ nullable: true })
    .isIn(promotionRewardTypes)
    .withMessage(
      "riders.referrer.reward.type must be CREDIT_WALLET, ORDER_DISCOUNT, or null",
    ),
  body("riders.referrer.reward.event")
    .optional({ nullable: true })
    .isIn(promotionRewardEvents)
    .withMessage(
      "riders.referrer.reward.event must be ORDER.COMPLETED, DELIVERY.COMPLETED, SIGNUP, or null",
    ),
  body("riders.referrer.reward.enabled")
    .optional({ nullable: true })
    .isBoolean()
    .withMessage("riders.referrer.reward.enabled must be a boolean"),
  body("riders.referrer.passiveReward")
    .optional()
    .isObject()
    .withMessage("riders.referrer.passiveReward must be an object"),
  body("riders.referrer.passiveReward.amount")
    .optional({ nullable: true })
    .isNumeric()
    .withMessage("riders.referrer.passiveReward.amount must be a number"),
  body("riders.referrer.passiveReward.type")
    .optional({ nullable: true })
    .isIn(promotionRewardTypes)
    .withMessage(
      "riders.referrer.passiveReward.type must be CREDIT_WALLET, ORDER_DISCOUNT, or null",
    ),
  body("riders.referrer.passiveReward.event")
    .optional({ nullable: true })
    .isIn(promotionRewardEvents)
    .withMessage(
      "riders.referrer.passiveReward.event must be ORDER.COMPLETED, DELIVERY.COMPLETED, SIGNUP, or null",
    ),
  body("riders.referrer.passiveReward.enabled")
    .optional({ nullable: true })
    .isBoolean()
    .withMessage("riders.referrer.passiveReward.enabled must be a boolean"),
  body("riders.referrer.passiveReward.duration")
    .optional({ nullable: true })
    .isNumeric()
    .withMessage("riders.referrer.passiveReward.duration must be a number"),
  body("riders.referrer.passiveReward.threshold")
    .optional({ nullable: true })
    .isNumeric()
    .withMessage("riders.referrer.passiveReward.threshold must be a number"),
  body("riders.referee.reward")
    .optional()
    .isObject()
    .withMessage("riders.referee.reward must be an object"),
  body("riders.referee.reward.amount")
    .optional({ nullable: true })
    .isNumeric()
    .withMessage("riders.referee.reward.amount must be a number"),
  body("riders.referee.reward.type")
    .optional({ nullable: true })
    .isIn(promotionRewardTypes)
    .withMessage(
      "riders.referee.reward.type must be CREDIT_WALLET, ORDER_DISCOUNT, or null",
    ),
  body("riders.referee.reward.event")
    .optional({ nullable: true })
    .isIn(promotionRewardEvents)
    .withMessage(
      "riders.referee.reward.event must be ORDER.COMPLETED, DELIVERY.COMPLETED, SIGNUP, or null",
    ),
  body("riders.referee.reward.enabled")
    .optional({ nullable: true })
    .isBoolean()
    .withMessage("riders.referee.reward.enabled must be a boolean"),

  body("vendors.referrer.reward")
    .optional()
    .isObject()
    .withMessage("vendors.referrer.reward must be an object"),
  body("vendors.referrer.reward.amount")
    .optional({ nullable: true })
    .isNumeric()
    .withMessage("vendors.referrer.reward.amount must be a number"),
  body("vendors.referrer.reward.type")
    .optional({ nullable: true })
    .isIn(promotionRewardTypes)
    .withMessage(
      "vendors.referrer.reward.type must be CREDIT_WALLET, ORDER_DISCOUNT, or null",
    ),
  body("vendors.referrer.reward.event")
    .optional({ nullable: true })
    .isIn(promotionRewardEvents)
    .withMessage(
      "vendors.referrer.reward.event must be ORDER.COMPLETED, DELIVERY.COMPLETED, SIGNUP, or null",
    ),
  body("vendors.referrer.reward.enabled")
    .optional({ nullable: true })
    .isBoolean()
    .withMessage("vendors.referrer.reward.enabled must be a boolean"),
  body("vendors.referrer.passiveReward")
    .optional()
    .isObject()
    .withMessage("vendors.referrer.passiveReward must be an object"),
  body("vendors.referrer.passiveReward.amount")
    .optional({ nullable: true })
    .isNumeric()
    .withMessage("vendors.referrer.passiveReward.amount must be a number"),
  body("vendors.referrer.passiveReward.type")
    .optional({ nullable: true })
    .isIn(promotionRewardTypes)
    .withMessage(
      "vendors.referrer.passiveReward.type must be CREDIT_WALLET, ORDER_DISCOUNT, or null",
    ),
  body("vendors.referrer.passiveReward.event")
    .optional({ nullable: true })
    .isIn(promotionRewardEvents)
    .withMessage(
      "vendors.referrer.passiveReward.event must be ORDER.COMPLETED, DELIVERY.COMPLETED, SIGNUP, or null",
    ),
  body("vendors.referrer.passiveReward.enabled")
    .optional({ nullable: true })
    .isBoolean()
    .withMessage("vendors.referrer.passiveReward.enabled must be a boolean"),
  body("vendors.referrer.passiveReward.duration")
    .optional({ nullable: true })
    .isNumeric()
    .withMessage("vendors.referrer.passiveReward.duration must be a number"),
  body("vendors.referrer.passiveReward.threshold")
    .optional({ nullable: true })
    .isNumeric()
    .withMessage("vendors.referrer.passiveReward.threshold must be a number"),
  body("vendors.referee.reward")
    .optional()
    .isObject()
    .withMessage("vendors.referee.reward must be an object"),
  body("vendors.referee.reward.amount")
    .optional({ nullable: true })
    .isNumeric()
    .withMessage("vendors.referee.reward.amount must be a number"),
  body("vendors.referee.reward.type")
    .optional({ nullable: true })
    .isIn(promotionRewardTypes)
    .withMessage(
      "vendors.referee.reward.type must be CREDIT_WALLET, ORDER_DISCOUNT, or null",
    ),
  body("vendors.referee.reward.event")
    .optional({ nullable: true })
    .isIn(promotionRewardEvents)
    .withMessage(
      "vendors.referee.reward.event must be ORDER.COMPLETED, DELIVERY.COMPLETED, SIGNUP, or null",
    ),
  body("vendors.referee.reward.enabled")
    .optional({ nullable: true })
    .isBoolean()
    .withMessage("vendors.referee.reward.enabled must be a boolean"),

  body("vendors.customers")
    .optional()
    .isObject()
    .withMessage("vendors.customers must be an object"),
  body("vendors.customers.referrer.reward")
    .optional()
    .isObject()
    .withMessage("vendors.customers.referrer.reward must be an object"),
  body("vendors.customers.referrer.reward.amount")
    .optional({ nullable: true })
    .isNumeric()
    .withMessage("vendors.customers.referrer.reward.amount must be a number"),
  body("vendors.customers.referrer.reward.type")
    .optional({ nullable: true })
    .isIn(promotionRewardTypes)
    .withMessage(
      "vendors.customers.referrer.reward.type must be CREDIT_WALLET, ORDER_DISCOUNT, or null",
    ),
  body("vendors.customers.referrer.reward.event")
    .optional({ nullable: true })
    .isIn(promotionRewardEvents)
    .withMessage(
      "vendors.customers.referrer.reward.event must be ORDER.COMPLETED, DELIVERY.COMPLETED, SIGNUP, or null",
    ),
  body("vendors.customers.referrer.reward.enabled")
    .optional({ nullable: true })
    .isBoolean()
    .withMessage("vendors.customers.referrer.reward.enabled must be a boolean"),
  body("vendors.customers.referee.reward")
    .optional()
    .isObject()
    .withMessage("vendors.customers.referee.reward must be an object"),
  body("vendors.customers.referee.reward.amount")
    .optional({ nullable: true })
    .isNumeric()
    .withMessage("vendors.customers.referee.reward.amount must be a number"),
  body("vendors.customers.referee.reward.type")
    .optional({ nullable: true })
    .isIn(promotionRewardTypes)
    .withMessage(
      "vendors.customers.referee.reward.type must be CREDIT_WALLET, ORDER_DISCOUNT, or null",
    ),
  body("vendors.customers.referee.reward.event")
    .optional({ nullable: true })
    .isIn(promotionRewardEvents)
    .withMessage(
      "vendors.customers.referee.reward.event must be ORDER.COMPLETED, DELIVERY.COMPLETED, SIGNUP, or null",
    ),
  body("vendors.customers.referee.reward.enabled")
    .optional({ nullable: true })
    .isBoolean()
    .withMessage("vendors.customers.referee.reward.enabled must be a boolean"),

  checkErrors,
];
