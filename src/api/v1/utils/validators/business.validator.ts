import { body, param } from "express-validator";
import { checkErrors } from ".";
import Business, {
  BusinessCategory,
  BusinessType,
} from "../../models/Business.model";

// Business Info Setup (Phase 1 Onboarding)
export const validateSetupBusinessInfo = [
  body("name")
    .exists({ checkNull: true, checkFalsy: true })
    .withMessage("Business name is required")
    .isLength({ min: 2 })
    .withMessage("Business name must have at least 2 characters"),
  body("businessCategory")
    .exists({ checkNull: true, checkFalsy: true })
    .withMessage("Business category is required")
    .isIn(Object.values(BusinessCategory))
    .withMessage(
      "Business category must be one of: restaurant, grocery, other",
    ),
  body("businessType")
    .exists({ checkNull: true, checkFalsy: true })
    .withMessage("Business type is required")
    .isIn(Object.values(BusinessType))
    .withMessage(
      "Business type must be one of: single, multiple, vendor, business",
    ),
  body("location")
    .exists({ checkNull: true, checkFalsy: true })
    .withMessage("Location is required")
    .isObject()
    .withMessage("Location must be an object"),
  body("location.lat")
    .exists({ checkNull: true, checkFalsy: true })
    .withMessage("Latitude (lat) is required in location")
    .isNumeric()
    .withMessage("Latitude (lat) must be a number"),
  body("location.lng")
    .exists({ checkNull: true, checkFalsy: true })
    .withMessage("Longitude (lng) is required in location")
    .isNumeric()
    .withMessage("Longitude (lng) must be a number"),
  body("location.address")
    .exists({ checkNull: true, checkFalsy: true })
    .withMessage("Address is required in location")
    .isString()
    .withMessage("Address must be a string"),
  body("location.city")
    .exists({ checkNull: true, checkFalsy: true })
    .withMessage("City is required in location")
    .isString()
    .withMessage("City must be a string"),
  body("location.country")
    .exists({ checkNull: true, checkFalsy: true })
    .withMessage("Country is required in location")
    .isString()
    .withMessage("Country must be a string"),
  body("logoUrl")
    .optional()
    .isString()
    .withMessage("Logo URL must be a string"),
  checkErrors,
];

// KYC Details Setup
export const validateSetupKycDetails = [
  body("businessId")
    .exists({ checkNull: true, checkFalsy: true })
    .withMessage("Business ID is required")
    .isString()
    .withMessage("Business ID must be a string"),
  // Add more KYC-specific fields as needed, e.g.:
  // body("documents").exists().withMessage("Documents are required"),
  checkErrors,
];

// Update Verification Step
export const validateUpdateVerificationStep = [
  body("businessId")
    .exists({ checkNull: true, checkFalsy: true })
    .withMessage("Business ID is required")
    .isString()
    .withMessage("Business ID must be a string"),
  body("step")
    .exists({ checkNull: true, checkFalsy: true })
    .withMessage("Step is required")
    .isString()
    .withMessage("Step must be a string"),
  checkErrors,
];

// Bank Details Setup
export const validateSetupBankDetails = [
  body("businessId")
    .optional()
    .isString()
    .withMessage("Business ID must be a string"),
  body("accountName")
    .exists({ checkNull: true, checkFalsy: true })
    .withMessage("Account name is required")
    .isString()
    .withMessage("Account name must be a string"),
  body("accountNumber")
    .exists({ checkNull: true, checkFalsy: true })
    .withMessage("Account number is required")
    .isString()
    .withMessage("Account number must be a string"),
  body("bankName")
    .exists({ checkNull: true, checkFalsy: true })
    .withMessage("Bank name is required")
    .isString()
    .withMessage("Bank name must be a string"),
  body("bankCode")
    .optional()
    .isString()
    .withMessage("Bank code must be a string"),
  checkErrors,
];

// Update General Business Details (excluding KYC and bank info)
export const validateUpdateBusinessDetails = [
  body("businessId")
    .exists({ checkNull: true, checkFalsy: true })
    .withMessage("Business ID is required")
    .isString()
    .withMessage("Business ID must be a string"),
  body("name")
    .optional()
    .isLength({ min: 2 })
    .withMessage("Business name must have at least 2 characters"),
  body("businessCategory")
    .optional()
    .isIn(["restaurant", "grocery", "other"])
    .withMessage(
      "Business category must be one of: restaurant, grocery, other",
    ),
  body("businessType")
    .optional()
    .isIn(["single", "multiple", "vendor", "business"])
    .withMessage(
      "Business type must be one of: single, multiple, vendor, business",
    ),
  body("location")
    .optional()
    .isObject()
    .withMessage("Location must be an object"),
  body("location.lat")
    .optional({ nullable: true })
    .isNumeric()
    .withMessage("Location latitude (lat) must be a number"),
  body("location.lng")
    .optional({ nullable: true })
    .isNumeric()
    .withMessage("Location longitude (lng) must be a number"),
  body("location.address")
    .optional({ nullable: true })
    .isString()
    .withMessage("Location address must be a string"),
  body("location.city")
    .optional({ nullable: true })
    .isString()
    .withMessage("Location city must be a string"),
  body("location.country")
    .optional({ nullable: true })
    .isString()
    .withMessage("Location country must be a string"),
  body("logoUrl")
    .optional()
    .isString()
    .withMessage("Logo URL must be a string"),
  body("category")
    .optional()
    .isString()
    .withMessage("Category must be a string"),
  body("description")
    .optional()
    .isString()
    .withMessage("Description must be a string"),
  body("country").optional().isString().withMessage("Country must be a string"),
  checkErrors,
];

export const validateBusinessOperations = [
  param("businessId")
    .exists({ checkNull: true, checkFalsy: true })
    .withMessage("Business ID is required")
    .isString()
    .withMessage("Business ID must be a string")
    .isMongoId()
    .withMessage("Business ID must be a valid Mongo ObjectId"),
  checkErrors,
];

export const validateOutletOperations = [
  param("outletId")
    .exists({ checkNull: true, checkFalsy: true })
    .withMessage("Outlet ID is required")
    .isString()
    .withMessage("Outlet ID must be a string")
    .isMongoId()
    .withMessage("Outlet ID must be a valid Mongo ObjectId"),
  checkErrors,
];

/**
 * Validator for generating a contract for a business.
 * Expects: businessId (string, required), name (string, required), date (string, required)
 */
export const validateGenerateContract = [
  body("businessId")
    .exists({ checkNull: true, checkFalsy: true })
    .withMessage("Business ID is required")
    .isString()
    .withMessage("Business ID must be a string")
    .isMongoId()
    .withMessage("Business ID must be a valid Mongo ObjectId"),
  body("name")
    .exists({ checkNull: true, checkFalsy: true })
    .withMessage("Name is required")
    .isString()
    .withMessage("Name must be a string"),
  body("date")
    .exists({ checkNull: true, checkFalsy: true })
    .withMessage("Date is required")
    .isISO8601()
    .withMessage("Date must be a valid ISO 8601 date"),
];

/**
 * Validator for generating a contract for a business.
 * Expects: businessId (string, required)
 */
export const validateDownloadContract = [
  body("businessId")
    .exists({ checkNull: true, checkFalsy: true })
    .withMessage("Business ID is required")
    .isString()
    .withMessage("Business ID must be a string")
    .isMongoId()
    .withMessage("Business ID must be a valid Mongo ObjectId"),
];

// Update Notification Preferences
export const validateUpdateNotificationPreferences = [
  body("notificationPreferences")
    .exists({ checkNull: true, checkFalsy: true })
    .withMessage("Notification preferences are required")
    .isObject()
    .withMessage("Notification preferences must be an object"),
  body("notificationPreferences.orderUpdates")
    .optional()
    .isObject()
    .withMessage("Order updates must be an object"),
  body("notificationPreferences.orderUpdates.app")
    .optional()
    .isBoolean()
    .withMessage("Order updates app preference must be a boolean"),
  body("notificationPreferences.orderUpdates.sms")
    .optional()
    .isBoolean()
    .withMessage("Order updates SMS preference must be a boolean"),
  body("notificationPreferences.orderUpdates.email")
    .optional()
    .isBoolean()
    .withMessage("Order updates email preference must be a boolean"),
  body("notificationPreferences.reviewAlerts")
    .optional()
    .isObject()
    .withMessage("Review alerts must be an object"),
  body("notificationPreferences.reviewAlerts.app")
    .optional()
    .isBoolean()
    .withMessage("Review alerts app preference must be a boolean"),
  body("notificationPreferences.reviewAlerts.sms")
    .optional()
    .isBoolean()
    .withMessage("Review alerts SMS preference must be a boolean"),
  body("notificationPreferences.reviewAlerts.email")
    .optional()
    .isBoolean()
    .withMessage("Review alerts email preference must be a boolean"),
  body("notificationPreferences.payoutUpdates")
    .optional()
    .isObject()
    .withMessage("Payout updates must be an object"),
  body("notificationPreferences.payoutUpdates.app")
    .optional()
    .isBoolean()
    .withMessage("Payout updates app preference must be a boolean"),
  body("notificationPreferences.payoutUpdates.sms")
    .optional()
    .isBoolean()
    .withMessage("Payout updates SMS preference must be a boolean"),
  body("notificationPreferences.payoutUpdates.email")
    .optional()
    .isBoolean()
    .withMessage("Payout updates email preference must be a boolean"),
  body("notificationPreferences.promotionsAndAnnouncement")
    .optional()
    .isObject()
    .withMessage("Promotions and announcement must be an object"),
  body("notificationPreferences.promotionsAndAnnouncement.app")
    .optional()
    .isBoolean()
    .withMessage(
      "Promotions and announcement app preference must be a boolean",
    ),
  body("notificationPreferences.promotionsAndAnnouncement.sms")
    .optional()
    .isBoolean()
    .withMessage(
      "Promotions and announcement SMS preference must be a boolean",
    ),
  body("notificationPreferences.promotionsAndAnnouncement.email")
    .optional()
    .isBoolean()
    .withMessage(
      "Promotions and announcement email preference must be a boolean",
    ),
  checkErrors,
];
