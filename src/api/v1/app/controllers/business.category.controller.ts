import { Request, Response } from "express";
import CategoryService from "../../services/category/category.service";
import respond from "../../utils/respond";

/**
 * Creates a new category for a business.
 */
export const createCategory = async (req: Request, res: Response) => {
  const outletId = req.params.outletId || req.body.outletId;
  const category = await CategoryService.createCategory(outletId, req.body);
  respond(res, 201, "Category created successfully.", category);
};

/**
 * Gets all categories for a business.
 */
export const getCategories = async (req: Request, res: Response) => {
  const outletId = req.params.outletId || req.body.outletId;
  const categories = await CategoryService.getCategories(outletId);
  respond(res, 200, "Categories fetched successfully.", categories);
};

/**
 * Gets a single category by its id and outletId.
 */
export const getCategoryById = async (req: Request, res: Response) => {
  const outletId = req.params.outletId || req.body.outletId;
  const categoryId = req.params.categoryId || req.body.categoryId;
  const category = await CategoryService.getCategoryById(outletId, categoryId);
  if (!category) {
    return respond(res, 404, "Category not found.");
  }
  respond(res, 200, "Category fetched successfully.", category);
};

/**
 * Updates a category by its id and outletId.
 */
export const updateCategory = async (req: Request, res: Response) => {
  const outletId = req.params.outletId || req.body.outletId;
  const categoryId = req.params.categoryId || req.body.categoryId;
  const category = await CategoryService.updateCategory(
    outletId,
    categoryId,
    req.body,
  );
  if (!category) {
    return respond(res, 404, "Category not found.");
  }
  respond(res, 200, "Category updated successfully.", category);
};

/**
 * Deletes a category by its id and outletId.
 */
export const deleteCategory = async (req: Request, res: Response) => {
  const outletId = req.params.outletId || req.body.outletId;
  const categoryId = req.params.categoryId || req.body.categoryId;
  const category = await CategoryService.deleteCategory(outletId, categoryId);
  if (!category) {
    return respond(res, 404, "Category not found.");
  }
  respond(res, 200, "Category deleted successfully.", category);
};
