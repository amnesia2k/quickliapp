import { body, param, query } from "express-validator";
import { checkErrors } from ".";

export const validateMarkAsFavourite = [
  param("outletId")
    .exists({ checkNull: true, checkFalsy: true })
    .withMessage("Outlet ID is required")
    .isMongoId()
    .withMessage("Outlet ID must be a valid Mongo ID"),
  checkErrors,
];

export const validateUnmarkAsFavourite = [
  param("outletId")
    .exists({ checkNull: true, checkFalsy: true })
    .withMessage("Outlet ID is required")
    .isMongoId()
    .withMessage("Outlet ID must be a valid Mongo ID"),
  checkErrors,
];
