import { UpdateQuery } from "mongoose";
import { Model, ObjectId, QueryOptions } from "mongoose";
import ENV from "../../constants/env.constant";
import jwt from "jsonwebtoken";
import { CustomError } from "..";
import logger from "../logger/logger.util";

/**
 * BaseServiceModel - A generic base class for MongoDB models/services.
 * Extend this class and override the static Model property with your Mongoose Model.
 * Provides basic CRUD operations.
 */
export abstract class BaseServiceModel<T> {
  // Each subclass should override this with their own Mongoose Model
  static Model: any;

  // constructor() {}

  get model() {
    return (this.constructor as typeof BaseServiceModel).Model;
  }

  async getById(id: string): Promise<T | null> {
    return this.model.findById(id);
  }

  async getAll(filter: any = {}): Promise<T[]> {
    return this.model.find(filter);
  }

  async create(data: Partial<T>): Promise<T> {
    return this.model.create(data);
  }

  async updateById(
    id: string | ObjectId,
    update: UpdateQuery<T>,
    options?: QueryOptions<any> | null,
  ): Promise<T | null> {
    return this.model.findByIdAndUpdate(id, update, options);
  }

  async deleteById(id: string): Promise<T | null> {
    return this.model.findByIdAndDelete(id);
  }

  async getByIdAndToken(id: string, token: string): Promise<T | null> {
    return this.model.findOne({
      _id: id,
      "tokens.accessToken": token,
    });
  }

  verifyOnlyAuthToken = async (token: string): Promise<any> => {
    try {
      // check if it exists
      if (!token) throw new CustomError("Invalid access token", 401);

      // check if it's valid
      const secret = ENV.ACCESS_TOKEN_SEC;
      let decoded: any;
      try {
        decoded = jwt.verify(token, secret);
      } catch (err) {
        // logger.error("at verifyOnlyAuthToken", err);
        throw new CustomError("Invalid or Expired Token", 401);
      }

      // check if user exists
      const user = await this.model.findOne({
        _id: decoded._id,
        "tokens.accessToken": token,
      });
      if (!user) throw new CustomError("Please Authenticate", 401);

      if (user?.deactivated)
        throw new CustomError(
          "Your account has been deactivated!, Contact Support for more detail",
          403,
        );

      return user;
    } catch (e: any) {
      // if something went wrong
      throw new CustomError(
        e?.message || "Please Authenticate",
        e?.statusCode || 401,
      );
    }
  };
}
