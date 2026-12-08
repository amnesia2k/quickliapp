import { param, query } from "express-validator";
import { checkErrors } from ".";
import { ANALYTICS_PERIODS } from "@/api/v1/utils/analytics/analytics.utils";

export const validateBusinessAnalytics = [
  param("businessId")
    .isString()
    .notEmpty()
    .withMessage("Business ID is required."),
  query("period")
    .optional()
    .isString()
    .isIn(ANALYTICS_PERIODS)
    .withMessage("Invalid analytics period."),
  checkErrors,
];

export const validateOutletAnalytics = [
  param("businessId")
    .isString()
    .notEmpty()
    .withMessage("Business ID is required."),
  param("outletId").isString().notEmpty().withMessage("Outlet ID is required."),
  query("period")
    .optional()
    .isString()
    .isIn(ANALYTICS_PERIODS)
    .withMessage("Invalid analytics period."),
  checkErrors,
];

export const validateStaffOutletAnalytics = [
  // param("businessId")
  //   .isString()
  //   .notEmpty()
  //   .withMessage("Business ID is required."),
  // param("outletId").isString().notEmpty().withMessage("Outlet ID is required."),
  query("period")
    .optional()
    .isString()
    .isIn(ANALYTICS_PERIODS)
    .withMessage("Invalid analytics period."),
  checkErrors,
];
