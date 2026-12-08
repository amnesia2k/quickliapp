import { body, param } from "express-validator";
import { checkErrors } from ".";

export const validateCreateOutletRating = [
  // body("orderId")
  //   .exists({ checkNull: true, checkFalsy: true })
  //   .withMessage("Order ID is required")
  //   .isMongoId()
  //   .withMessage("Order ID must be a valid Mongo ID"),
  body("rating")
    .exists({ checkNull: true, checkFalsy: true })
    .withMessage("Rating is required")
    .isInt({ min: 1, max: 5 })
    .withMessage("Rating must be an integer between 1 and 5"),
  body("review").optional().isString().withMessage("Review must be a string"),
  param("outletId")
    .exists({ checkNull: true, checkFalsy: true })
    .withMessage("Outlet ID is required")
    .isMongoId()
    .withMessage("Outlet ID must be a valid Mongo ID"),
  checkErrors,
];

export const validateGetOutletRatings = [
  // param("outletId")
  //   .exists({ checkNull: true, checkFalsy: true })
  //   .withMessage("Outlet ID is required")
  //   .isMongoId()
  //   .withMessage("Outlet ID must be a valid Mongo ID"),
  // checkErrors,
];

export const validateAddOutletDiscussion = [
  param("ratingId")
    .exists({ checkNull: true, checkFalsy: true })
    .withMessage("Rating ID is required")
    .isMongoId()
    .withMessage("Rating ID must be a valid Mongo ID"),
  body("message")
    .exists({ checkNull: true, checkFalsy: true })
    .withMessage("Message is required")
    .isString()
    .withMessage("Message must be a string"),
  checkErrors,
];

export const validateReportOutletReview = [
  param("ratingId")
    .exists({ checkNull: true, checkFalsy: true })
    .withMessage("Rating ID is required")
    .isMongoId()
    .withMessage("Rating ID must be a valid Mongo ID"),
  body("reason")
    .exists({ checkNull: true, checkFalsy: true })
    .withMessage("Reason is required")
    .isString()
    .withMessage("Reason must be a string"),
  body("comment").optional().isString().withMessage("Comment must be a string"),
  checkErrors,
];

export const validateGetOutletAverage = [
  // param("outletId")
  //   .exists({ checkNull: true, checkFalsy: true })
  //   .withMessage("Outlet ID is required")
  //   .isMongoId()
  //   .withMessage("Outlet ID must be a valid Mongo ID"),
  // checkErrors,
];
