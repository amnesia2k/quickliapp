import { Request, Response } from "express";
import thoughtService from "../../services/support/thought.service";
import respond from "../../utils/respond";

// Admin gets all user thoughts (with optional filter)
export const getAllThoughts = async (req: Request, res: Response) => {
  const { category, page, limit } = req.query;

  const thoughts = await thoughtService.getAllThoughts({
    category: category as any,
    page: page ? Number(page) : 1,
    limit: limit ? Number(limit) : 20,
  });

  respond(res, 200, "All user thoughts retrieved successfully", thoughts);
};
