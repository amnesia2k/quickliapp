import { Router } from "express";
import {
  createProduct,
  getProducts,
  getProductById,
  updateProduct,
  deleteProduct,
} from "../controllers/business.products.controller";
import {
  validateCreateProduct,
  validateUpdateProduct,
  validateGetProductById,
  validateDeleteProduct,
} from "../../utils/validators/business.product.validator";

const router = Router({ mergeParams: true });

// All routes require vendor authentication
// router.use(verifyVendorAuthToken);

// Create a new product for a business outlet
router.post("/", validateCreateProduct, createProduct);

// Get all products for a business outlet (with optional filters)
router.get("/", getProducts);

// Get a single product by its id for a business outlet
router.get("/:productId", validateGetProductById, getProductById);

// Update a product for a business outlet
router.put("/:productId", validateUpdateProduct, updateProduct);

// Delete a product for a business outlet
router.delete("/:productId", validateDeleteProduct, deleteProduct);

export default router;
