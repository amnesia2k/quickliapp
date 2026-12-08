import { body } from "express-validator";
import { checkErrors } from ".";

export const validateResolveAccountDetails = [
  body("account_number")
    .exists()
    .withMessage("account_number address cannot be empty")
    .isNumeric()
    .withMessage("Provide a valid account_number!"),

  body("bank_code")
    .exists()
    .withMessage("bank_code address cannot be empty")
    .isNumeric()
    .withMessage("Provide a valid bank_code!"),

  checkErrors,
];
