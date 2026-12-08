import { body, param, query } from "express-validator";
import { checkErrors } from ".";

// Invite Staff Validator
export const validateInviteStaff = [
  //   body("businessId")
  //     .exists({ checkNull: true, checkFalsy: true })
  //     .withMessage("Business ID is required")
  //     .isString()
  //     .withMessage("Business ID must be a string"),
  body("fullName")
    .exists({ checkNull: true, checkFalsy: true })
    .withMessage("Full name is required")
    .isString()
    .withMessage("Full name must be a string"),
  body("email")
    .exists({ checkNull: true, checkFalsy: true })
    .withMessage("Email is required")
    .isEmail()
    .withMessage("Email must be valid"),
  body("phone")
    .exists({ checkNull: true, checkFalsy: true })
    .withMessage("Phone number is required")
    .isString()
    .withMessage("Phone number must be a string"),
  body("role")
    .optional()
    .isIn(["admin", "manager", "support"])
    .withMessage("Role must be one of: admin, manager, support"),
  //   body("invitedBy")
  //     .optional()
  //     .isString()
  //     .withMessage("InvitedBy must be a string"),
  checkErrors,
];

// Staff Login Validator
export const validateLoginStaff = [
  body("username")
    .exists({ checkNull: true, checkFalsy: true })
    .withMessage("Username (email or phone) is required")
    .isString()
    .withMessage("Username must be a string"),
  body("password")
    .exists({ checkNull: true, checkFalsy: true })
    .withMessage("Password is required")
    .isString()
    .withMessage("Password must be a string"),
  body("method")
    .exists({ checkNull: true, checkFalsy: true })
    .withMessage("Login method is required")
    .isIn(["email", "phone"])
    .withMessage("Method must be either 'email' or 'phone'"),
  //   body("businessId")
  //     .exists({ checkNull: true, checkFalsy: true })
  //     .withMessage("Business ID is required")
  //     .isString()
  //     .withMessage("Business ID must be a string"),
  checkErrors,
];

// Request Staff Password Reset Validator
export const validateRequestStaffPasswordReset = [
  //   body("businessId")
  //     .exists({ checkNull: true, checkFalsy: true })
  //     .withMessage("Business ID is required")
  //     .isString()
  //     .withMessage("Business ID must be a string"),
  body("email").optional().isEmail().withMessage("Email must be valid"),
  body("phone")
    .optional()
    .isString()
    .withMessage("Phone number must be a string"),
  body().custom((value, { req }) => {
    if (!req.body.email && !req.body.phone) {
      throw new Error("Either email or phone is required");
    }
    return true;
  }),
  checkErrors,
];

// Reset Staff Password Validator
export const validateResetStaffPassword = [
  //   body("businessId")
  //     .exists({ checkNull: true, checkFalsy: true })
  //     .withMessage("Business ID is required")
  //     .isString()
  //     .withMessage("Business ID must be a string"),
  body("code")
    .exists({ checkNull: true, checkFalsy: true })
    .withMessage("OTP code is required")
    .isString()
    .withMessage("OTP code must be a string"),
  body("newPassword")
    .exists({ checkNull: true, checkFalsy: true })
    .withMessage("New password is required")
    .isString()
    .withMessage("New password must be a string"),
  body("email").optional().isEmail().withMessage("Email must be valid"),
  body("phone")
    .optional()
    .isString()
    .withMessage("Phone number must be a string"),
  body().custom((value, { req }) => {
    if (!req.body.email && !req.body.phone) {
      throw new Error("Either email or phone is required");
    }
    return true;
  }),
  checkErrors,
];

// Get Staff List Validator
export const validateGetStaffList = [
  //   query("businessId")
  //     .exists({ checkNull: true, checkFalsy: true })
  //     .withMessage("Business ID is required in query")
  //     .isString()
  //     .withMessage("Business ID must be a string"),
  checkErrors,
];

// Get Staff By Id Validator
export const validateGetStaffById = [
  param("staffId")
    .exists({ checkNull: true, checkFalsy: true })
    .withMessage("Staff ID is required")
    .isString()
    .withMessage("Staff ID must be a string"),
  checkErrors,
];

// Update Staff Validator
export const validateUpdateStaff = [
  body("fullName")
    .optional()
    .isString()
    .withMessage("Full name must be a string"),
  body("profilePicture")
    .optional()
    .isString()
    .withMessage("Profile picture must be a string"),
  //   body("phone")
  //     .optional()
  //     .isString()
  //     .withMessage("Phone number must be a string"),
  checkErrors,
];

// Update Staff Notification Preferences Validator
export const validateUpdateStaffNotificationPreferences = [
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

export const validateUpdateStaffBusiness = [
  param("staffId")
    .exists({ checkNull: true, checkFalsy: true })
    .withMessage("Staff ID is required")
    .isString()
    .withMessage("Staff ID must be a string"),
  body("fullName")
    .optional()
    .isString()
    .withMessage("Full name must be a string"),
  body("role")
    .optional()
    .isIn(["admin", "manager", "support"])
    .withMessage("Role must be one of: admin, manager, support"),
  body("status")
    .optional()
    .isIn(["active", "inactive", "invited"])
    .withMessage("Status must be one of: active, inactive, invited"),
  body("profilePicture")
    .optional()
    .isString()
    .withMessage("Profile picture must be a string"),
  body("phone")
    .optional()
    .isString()
    .withMessage("Phone number must be a string"),
  checkErrors,
];

// Remove Staff Validator
export const validateRemoveStaff = [
  param("staffId")
    .exists({ checkNull: true, checkFalsy: true })
    .withMessage("Staff ID is required")
    .isString()
    .withMessage("Staff ID must be a string"),
  checkErrors,
];

// Refresh Staff Auth Token Validator
export const validateRefreshStaffAuthToken = [
  query("token")
    .exists({ checkNull: true, checkFalsy: true })
    .withMessage("Token is required")
    .isString()
    .withMessage("Token must be a string"),
  checkErrors,
];
