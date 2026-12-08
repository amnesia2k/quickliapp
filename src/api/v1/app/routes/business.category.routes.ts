import { Router } from "express";
import {
  createCategory,
  getCategories,
  getCategoryById,
  updateCategory,
  deleteCategory,
} from "../controllers/business.category.controller";
import {
  validateCreateCategory,
  validateUpdateCategory,
  validateGetCategoryById,
  validateDeleteCategory,
} from "../../utils/validators/business.category.validator";

const router = Router({ mergeParams: true });

// Create a new category for a business
router.post("/", validateCreateCategory, createCategory);

// Get all categories for a business
router.get("/", getCategories);

// Get a single category by its id and businessId
router.get("/:categoryId", validateGetCategoryById, getCategoryById);

// Update a category by its id and businessId
router.put("/:categoryId", validateUpdateCategory, updateCategory);

// Delete a category by its id and businessId
router.delete("/:categoryId", validateDeleteCategory, deleteCategory);

export default router;
