import { param } from "express-validator";
import { checkErrors } from ".";

export const validateAccount = [
  param("accountId").isMongoId().withMessage("Invalid account id"),
  checkErrors,
];
