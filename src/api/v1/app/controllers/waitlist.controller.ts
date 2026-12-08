import { Request, Response } from "express";
import WaitlistUserService from "../../services/waitlist/waitlist.service";
import respond from "../../utils/respond";
import mongoose from "mongoose";

/**
 * Create a new waitlist user
 * @route POST /api/v1/waitlist
 */
export const createWaitlistUser = async (req: Request, res: Response) => {
  try {
    const { fullName, email } = req.body;
    if (!fullName || !email) {
      return respond(res, 400, "Missing required fields: fullName or email");
    }
    const user = await WaitlistUserService.createWaitlistUser({
      fullName,
      email,
    });
    respond(res, 201, "Waitlist user created successfully.", user);
  } catch (err: any) {
    respond(res, 400, err.message || "Failed to create waitlist user");
  }
};

/**
 * Get all waitlist users (with optional pagination)
 * @route GET /api/v1/waitlist
 */
export const getWaitlistUsers = async (req: Request, res: Response) => {
  try {
    const { page, limit, ...query } = req.query;
    const options: any = {};
    if (page && limit) {
      options.paginate = {
        page: Number(page),
        limit: Number(limit),
      };
    }
    const users = await WaitlistUserService.getWaitlistUsers(query, options);
    respond(res, 200, "Waitlist users fetched successfully.", users);
  } catch (err: any) {
    respond(res, 500, err.message || "Failed to fetch waitlist users");
  }
};

/**
 * Get a single waitlist user by ID
 * @route GET /api/v1/waitlist/:id
 */
export const getWaitlistUserById = async (req: Request, res: Response) => {
  const { id } = req.params;
  if (!mongoose.Types.ObjectId.isValid(id)) {
    return respond(res, 400, "Invalid waitlist user id");
  }
  const user = await WaitlistUserService.getWaitlistUserById(id);
  if (!user) {
    return respond(res, 404, "Waitlist user not found");
  }
  respond(res, 200, "Waitlist user fetched successfully.", user);
};

/**
 * Update a waitlist user by ID
 * @route PATCH /api/v1/waitlist/:id
 */
export const updateWaitlistUser = async (req: Request, res: Response) => {
  const { id } = req.params;
  if (!mongoose.Types.ObjectId.isValid(id)) {
    return respond(res, 400, "Invalid waitlist user id");
  }
  const updatedUser = await WaitlistUserService.updateWaitlistUser(
    id,
    req.body,
  );
  if (!updatedUser) {
    return respond(res, 404, "Waitlist user not found");
  }
  respond(res, 200, "Waitlist user updated successfully.", updatedUser);
};

/**
 * Delete a waitlist user by ID
 * @route DELETE /api/v1/waitlist/:id
 */
export const deleteWaitlistUser = async (req: Request, res: Response) => {
  const { id } = req.params;
  if (!mongoose.Types.ObjectId.isValid(id)) {
    return respond(res, 400, "Invalid waitlist user id");
  }
  const deleted = await WaitlistUserService.deleteWaitlistUser(id);
  if (!deleted) {
    return respond(res, 404, "Waitlist user not found");
  }
  respond(res, 200, "Waitlist user deleted successfully.", deleted);
};
