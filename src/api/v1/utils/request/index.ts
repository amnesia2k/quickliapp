import { Request } from "express";

export interface ExtendedRequest<T = any> extends Request {
  user: {
    id: string;
    email?: string;
    password?: string;
    [key: string]: any;
  };
  body: T;
  query: {
    code?: string;
  };
}
