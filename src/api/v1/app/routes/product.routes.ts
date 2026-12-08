import { Router } from "express";
import {
  getProducts /*, getProductById */,
} from "../controllers/product.controller";

const router = Router({ mergeParams: true });

// Get all products (user-facing) with optional filters
router.get("/", getProducts);

// Get a single product by its id (user-facing)
// router.get("/:productId", getProductById);

export default router;
