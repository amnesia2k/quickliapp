import { body, param } from "express-validator";
import { checkErrors } from ".";

const businessIdParam = [
  param("businessId").isMongoId().withMessage("Invalid business id"),
];

export const validateUpdateBusiness = [
  ...businessIdParam,

  body("name").optional().isString().trim(),
  body("email").optional().isEmail(),
  body("phone").optional().isString().trim(),
  body("category").optional().isString().trim(),
  body("description").optional().isString().trim(),

  body("businessType")
    .optional()
    .isIn(["vendor", "business", "single", "multiple"])
    .withMessage("businessType must be vendor, business, single or multiple"),
  body("businessCategory")
    .optional()
    .isIn(["restaurant", "grocery", "other"])
    .withMessage("businessCategory must be restaurant, grocery or other"),

  body("logoUrl").optional().isString().trim(),
  body("businessEntityType")
    .optional()
    .isIn([
      "private_limited_liability_company",
      "business_name_enterprise",
      "sole_proprietorship",
      "partnership_llp",
      "cooperative_society_association",
      "public_limited_company",
      "not_yet_registered",
    ]),

  body("country").optional().isString().trim(),

  body("location").optional().isObject(),
  body("location.lat").optional().isNumeric(),
  body("location.lng").optional().isNumeric(),
  body("location.address").optional().isString().trim(),
  body("location.city").optional().isString().trim(),
  body("location.state").optional().isString().trim(),
  body("location.country").optional().isString().trim(),
  body("location.placeId").optional().isString().trim(),

  checkErrors,
];

export const validateUpdateBusinessCommission = [
  ...businessIdParam,

  body("commission")
    .exists({ checkNull: true })
    .withMessage("commission is required")
    .isObject()
    .withMessage("commission must be an object"),
  body("commission.commissionType")
    .exists({ checkNull: true })
    .isIn(["percentage", "flat"])
    .withMessage("commissionType must be percentage or flat"),
  body("commission.value")
    .exists({ checkNull: true })
    .isNumeric()
    .withMessage("commission value must be a number"),

  checkErrors,
];
