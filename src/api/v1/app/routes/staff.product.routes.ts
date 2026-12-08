import { Router } from "express";
import {
  createMyOutletProduct,
  getMyOutletProducts,
  getMyOutletProductById,
  updateMyOutletProduct,
  deleteMyOutletProduct,
} from "../controllers/staff.product.controller";
import { verifyStaffAuthToken } from "../middlewares/auth.middleware";
import {
  validateCreateProduct,
  validateUpdateProduct,
  validateGetProductById,
  validateDeleteProduct,
} from "../../utils/validators/staff.product.validator";
import { authorize } from "../middlewares/authorize";
import { PERMISSIONS } from "@/api/v1/utils/permissions";

const router = Router({ mergeParams: true });

// All routes require staff authentication
router.use(verifyStaffAuthToken);

router.use(authorize([PERMISSIONS.view.products]));

// Get all products for the current staff's outlet (with optional filters)
router.get("/", getMyOutletProducts);

// Get a single product by its id for the current staff's outlet
router.get("/:productId", validateGetProductById, getMyOutletProductById);

router.use(authorize([PERMISSIONS.manage.products]));

// Create a new product for the current staff's outlet
router.post("/", validateCreateProduct, createMyOutletProduct);

// Update a product for the current staff's outlet
router.put("/:productId", validateUpdateProduct, updateMyOutletProduct);

// Delete a product for the current staff's outlet
router.delete("/:productId", validateDeleteProduct, deleteMyOutletProduct);

export default router;
