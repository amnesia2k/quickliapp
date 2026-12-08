import { NextFunction, Request, Response } from "express";
import { errorResponder } from "./error.responder";
import { IUser } from "@/api/v1/models/User.model";
import { IDriver } from "@/api/v1/models/Driver.model";

export type anyType = { [key: string]: any };

export interface IRequest extends Request {
  user: IUser | IDriver | any;
  // delivery?: IDelivery;
  // io: Server;
}

type Func = (
  req: IRequest,
  res: Response,
  next: NextFunction,
) => Promise<Response | NextFunction | void>;

export const catchAsync =
  (fun: Func) => (req: any, res: Response, next: NextFunction) => {
    fun(req, res, next).catch((error: Error) => {
      errorResponder({ error, req, res, next });
      // next(error);
    });
  };

type SFunc = (
  req: Request,
  res: Response,
  next: NextFunction,
) => Response | NextFunction | void;
export const catchSync =
  (fun: SFunc) => (req: Request, res: Response, next: NextFunction) => {
    try {
      return fun(req, res, next);
    } catch (error) {
      errorResponder({ error, res, req, next });
    }
  };

type Fun = (
  req: Request,
  res: Response,
  next: NextFunction,
) => Response | NextFunction | void;
export const catchError =
  (func: Fun) => (req: Request, res: Response, next: NextFunction) =>
    func(req, res, next);
