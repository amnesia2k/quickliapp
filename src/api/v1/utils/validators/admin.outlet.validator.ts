import { body, param } from "express-validator";
import { checkErrors } from ".";

export const validateAdminUpdateOutlet = [
  param("id").isMongoId().withMessage("Invalid outlet ID"),

  body("name").optional().isString().trim(),
  body("phone").optional().isString().trim(),
  body("email").optional().isEmail().normalizeEmail(),

  body("location").optional().isObject(),
  body("location.lat").optional().isNumeric(),
  body("location.lng").optional().isNumeric(),
  body("location.address").optional().isString().trim(),
  body("location.city").optional().isString().trim(),
  body("location.state").optional().isString().trim(),
  body("location.country").optional().isString().trim(),
  body("location.placeId").optional().isString().trim(),

  body("image").optional().isString().trim(),

  body("status")
    .optional()
    .isIn(["active", "inactive"])
    .withMessage("Status must be either 'active' or 'inactive'"),

  body("online").optional().isBoolean().withMessage("Online must be a boolean"),

  body("openingHours")
    .optional()
    .isArray()
    .withMessage("Opening hours must be an array"),

  body("openingHours.*.day").optional().isString().trim(),

  body("openingHours.*.open").optional().isString().trim(),

  body("openingHours.*.close").optional().isString().trim(),

  body("visible")
    .optional()
    .isBoolean()
    .withMessage("Visible must be a boolean"),

  body("isHq").optional().isBoolean().withMessage("isHq must be a boolean"),

  checkErrors,
];
