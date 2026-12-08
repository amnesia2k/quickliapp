import { ReceiverType } from "../models/Notification.model";
export type ILevel =
  | "starter"
  | "influencer"
  | "ambassador"
  | "champion"
  | "legend";

export enum Level {
  starter = "starter",
  influencer = "influencer",
  ambassador = "ambassador",
  champion = "champion",
  legend = "legend",
}

export type IEntityType =
  | "user"
  | "vendor"
  | "admin"
  | "driver"
  | "staff"
  | "outlet";

export enum IEntityTypeValues {
  user = "user",
  vendor = "vendor",
  admin = "admin",
  driver = "driver",
  staff = "staff",
  outlet = "outlet",
}
