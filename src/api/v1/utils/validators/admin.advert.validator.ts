import { body } from "express-validator";
import { checkErrors } from ".";
import { ActionType, AdvertType } from "../../models/Advert.model";

/**
 * @desc Validate getting all orders by status
 * Example: GET /admins/orders/?status=awaiting&page=1&limit=10
 */
export const validateCreateAdvert = [
  body("advertType")
    .exists({ checkNull: true })
    .withMessage("Advert type is required")
    .isIn(Object.values(AdvertType))
    .withMessage("Invalid advert type"),

  body("imageUrl")
    .exists({ checkNull: true })
    .withMessage("Image URL is required")
    .isString()
    .withMessage("Image URL must be a string"),

  body("actionType")
    .exists({ checkNull: true })
    .withMessage("Action type is required")
    .isIn(Object.values(ActionType))
    .withMessage("Invalid action type"),

  body("title").optional().isString().withMessage("Title must be a string"),

  body("active").optional().isBoolean().withMessage("Active must be a boolean"),

  body("startDate")
    .optional()
    .isISO8601()
    .withMessage("Start date must be a valid ISO8601 date"),

  body("endDate")
    .optional()
    .isISO8601()
    .withMessage("End date must be a valid ISO8601 date"),

  body("isGlobal")
    .optional()
    .isBoolean()
    .withMessage("isGlobal must be a boolean")
    .toBoolean(),

  body("businessId")
    .optional()
    .isMongoId()
    .withMessage("businessId must be a valid Mongo ID"),

  body("outletId")
    .optional()
    .isMongoId()
    .withMessage("outletId must be a valid Mongo ID"),

  body("radius")
    .optional()
    .isFloat({ gt: 0 })
    .withMessage("radius must be a number greater than 0")
    .toFloat(),

  body().custom((_value, { req }) => {
    if (req.body.isGlobal) return true;

    if (!req.body.businessId && !req.body.outletId) {
      throw new Error(
        "Either businessId or outletId is required for non-global adverts",
      );
    }

    return true;
  }),

  checkErrors,
];
