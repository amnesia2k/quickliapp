import { body } from "express-validator";
import { checkErrors } from ".";

export const validateTopupWallet = [
  body("amount")
    .exists({ checkNull: true, checkFalsy: true })
    .withMessage("Amount cannot be empty!")
    .isNumeric()
    .withMessage("Provide a valid amount!"),

  body("paymentChannel")
    .exists({ checkNull: true, checkFalsy: true })
    .withMessage("paymentChannel is required when paymentMethod is 'online'")
    .isString()
    .withMessage("paymentChannel must be a string")
    .isIn(["card", "bank_transfer", "bank", "ussd"])
    .withMessage(
      "paymentChannel must be one of: 'card', 'bank_transfer', 'bank' or 'ussd'",
    ),
  checkErrors,
];
