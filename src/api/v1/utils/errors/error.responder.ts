import { NextFunction, Request, Response } from "express";
import { JsonWebTokenError, TokenExpiredError } from "jsonwebtoken";
import { Error as MongooseError } from "mongoose";
import { MulterError } from "multer";
import { CustomError } from "..";
import ENV from "@/api/v1/constants/env.constant";
import { logger } from "../logger/logger.util";
import respond from "../respond";
// firestore.FieldValue.serverTimestamp()
type ER = {
  error: Error | any;
  req: Request;
  res: Response;
  next?: NextFunction;
};

export const errorResponder = ({ error, req, res, next }: ER) => {
  if (ENV.NODE_ENV !== "production") console.error({ error });

  const e = error as unknown as CustomError;
  if (e?.message) logger.error(e.message);

  if (error instanceof CustomError) {
    return respond(res, error.statusCode, error.message, error.error);
  } else if (error instanceof Error) {
    return respond(res, 500, error.message);
  }

  if (error instanceof MongooseError.CastError)
    return respond(res, 400, error.message);

  //   if (error instanceof AxiosError)
  //     return respond(res, error.status || 500, error.message);

  if (error instanceof MongooseError) return respond(res, 500, error.message);

  if (error instanceof TypeError) return respond(res, 400, error.message);

  if (error instanceof TokenExpiredError)
    return respond(res, 401, error.message);

  if (error instanceof JsonWebTokenError)
    return respond(res, 401, error.message);
  if (error instanceof MulterError) return respond(res, 500, error.message);

  // firebase
  // if (error instanceof FirebaseError)
  //   return respond(res, 500, error.message, { code: error.code });
  //   if (error instanceof Joi.ValidationError)
  // return respond(res, 400, error.message);
  logger.error(error);

  return respond(res, 500, "unexpected error");
};
