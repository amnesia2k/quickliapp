import { NextFunction, Request, Response } from "express";
import { errorResponder } from "@/api/v1/utils/errors/error.responder";

export const globalErrorhandler = (
  error: Error,
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  console.log("global error");
  errorResponder({ error, req, res, next });
};
