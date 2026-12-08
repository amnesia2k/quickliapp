import { Router } from "express";
import {
  getUserCategories,
  getUserCategoryById,
} from "../controllers/user.category.controller";

const router = Router();

// Get all categories for an outlet (user-facing)
router.get("/:outletId", getUserCategories);

// Get a single category by categoryId and outletId (user-facing)
router.get("/:outletId/:categoryId", getUserCategoryById);

export default router;
