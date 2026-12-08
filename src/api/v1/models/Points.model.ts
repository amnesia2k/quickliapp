import { Document, model, Schema, Types } from "mongoose";
import { IEntityType, IEntityTypeValues } from "../types/shared";

import { IPointCategory } from "./Settings.model";

export enum PointsStatus {
  PENDING = "pending",
  CREDITED = "credited",
  REDEEMMED = "redeemmed",
}

export interface IPoints extends Document {
  title: string;
  category: IPointCategory;
  point: number;
  pointBalance: number;
  userId: Types.ObjectId;
  userType: IEntityType;
  expiryDate?: Date;
  redeemmed: boolean;
  status: PointsStatus;
  createdAt: Date;
  updatedAt: Date;
}

const pointsSchema = new Schema<IPoints>(
  {
    title: {
      type: String,
      required: true,
    },
    category: {
      type: String,

      required: true,
    },
    point: {
      type: Number,
      required: true,
    },
    pointBalance: {
      type: Number,
      default: 0,
    },
    userId: {
      type: Schema.Types.ObjectId,
      required: true,
    },
    userType: {
      type: String,
      enum: Object.values(IEntityTypeValues),
      required: true,
      default: IEntityTypeValues.user,
    },
    expiryDate: {
      type: Date,
    },
    redeemmed: {
      type: Boolean,
      default: false,
    },
    status: {
      type: String,
      enum: Object.values(PointsStatus),
      default: PointsStatus.PENDING,
    },
  },
  {
    timestamps: true,
  },
);

export const Points = model<IPoints>("points", pointsSchema);
