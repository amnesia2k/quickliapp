import mongoose from "mongoose";

export interface PaginatedResult<T> {
  docs: T[];
  totalDocs: number;
  limit: number;
  page?: number;
  hasPrevPage: boolean;
  hasNextPage: boolean;
}

export type IObjectId = mongoose.Types.ObjectId;
export type ObjectId = mongoose.Types.ObjectId;
