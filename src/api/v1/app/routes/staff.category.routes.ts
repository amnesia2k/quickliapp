import { Router } from "express";
import {
  createCategory,
  getCategories,
  getCategoryById,
  updateCategory,
  deleteCategory,
} from "../controllers/staff.category.controller";
import {
  validateCreateCategory,
  validateUpdateCategory,
  validateGetCategoryById,
  validateDeleteCategory,
} from "../../utils/validators/staff.category.validator";

const router = Router({ mergeParams: true });

// Create a new category for a outlet
router.post("/", validateCreateCategory, createCategory);

// Get all categories for a outlet
router.get("/", getCategories);

// Get a single category by its id and outletId
router.get("/:categoryId", validateGetCategoryById, getCategoryById);

// Update a category by its id and outletId
router.put("/:categoryId", validateUpdateCategory, updateCategory);

// Delete a category by its id and outletId
router.delete("/:categoryId", validateDeleteCategory, deleteCategory);

export default router;
