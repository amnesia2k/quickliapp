// import userValidator from "./user.validator"
import { NextFunction, Request, Response } from "express";
import { validationResult } from "express-validator";
import respond from "../respond";
import { FilterQuery } from "mongoose";

/****
 * @params props is like a referennce to find a dupulicate document
 * @params model is a Moongose.model like User
 */
export const isDuplicate = (props: object, model: any) => model.findOne(props);

export const isDuplicateFB = async (props: object, model: any) => {
  const key = Object.keys(props)[0];
  const dup = await model.where(key, "==", props[key]).get();
  return dup.empty == false;
};

export const isEmpty = (string: any) => {
  if (string == "" || string == null) return true;

  return false;
};

/**
 * Duplicate validator, is a validation helper that validates a value based on the query passed
 * @param value - value to search!
 * @param query - param @Schema ->@User.model
 */
export const duplicateValidator = async (
  value: string,
  query: string,
  Model: any,
) => {
  if (value) {
    const _isDuplicate = await isDuplicate({ [query]: value }, Model);
    if (_isDuplicate) throw new Error(`${query} is taken`);
  }

  return true;
};

export const customModelValidator = async (
  query: FilterQuery<any>,
  Model: any,
  message: any,
) => {
  const _isDuplicate = await isDuplicate(query, Model);

  if (_isDuplicate)
    throw new Error(message || `${Object.keys(query)?.[0]} is taken`);

  return true;
};

export const checkErrors = (req: Request, res: Response, next: () => any) => {
  const errorValidation = validationResult(req);
  const errors: any = {};
  if (!errorValidation.isEmpty()) {
    // this will minify the errors for the frontend guys
    for (const error of errorValidation?.array({ onlyFirstError: true })) {
      const { param, msg } = error;

      errors[param] = msg;
    }

    return respond(res, 400, "VALIDATION_ERROR", errors);
  }

  return next();
};

export default {
  isDuplicate,
  isEmpty,
  check: checkErrors,
};
