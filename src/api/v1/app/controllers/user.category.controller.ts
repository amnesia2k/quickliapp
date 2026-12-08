import { Request, Response } from "express";
import CategoryService from "../../services/category/category.service";
import respond from "../../utils/respond";
import mongoose from "mongoose";

/**
 * Gets all categories for an outlet (user-facing).
 */
export const getUserCategories = async (req: Request, res: Response) => {
  const outletId = req.params.outletId as any;

  const categories = await CategoryService.getCategories(outletId);
  respond(res, 200, "Categories fetched successfully.", categories);
};

/**
 * Gets a single category by its id and outletId (user-facing).
 */
export const getUserCategoryById = async (req: Request, res: Response) => {
  const outletId = req.params.outletId as any;
  const categoryId = req.params.categoryId as any;

  console.log({
    outletId,
    categoryId,
  });

  const category = await CategoryService.getCategoryById(outletId, categoryId);
  if (!category) {
    return respond(res, 404, "Category not found.");
  }
  respond(res, 200, "Category fetched successfully.", category);
};
