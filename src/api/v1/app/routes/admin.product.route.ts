import { Router } from "express";
import {
  getAdminProductById,
  listAdminProducts,
  updateAdminProduct,
  approveAdminProduct,
  publishAdminProduct,
  unpublishAdminProduct,
  createAdminProduct,
} from "../controllers/admin.product.controller";
import { exportProducts } from "../controllers/product.controller";
import { PERMISSIONS } from "../../utils/permissions";
import authorizeAdmin from "../middlewares/authorize.admin";
import { validateCreateAdminProduct } from "../../utils/validators/admin.product.validator";

const router = Router({ mergeParams: true });

router.use(authorizeAdmin([PERMISSIONS.view.products]));

router.get("/", listAdminProducts);
router.get("/export", exportProducts);
router.get("/:productId", getAdminProductById);

router.use(authorizeAdmin([PERMISSIONS.manage.products]));

router.post("/", validateCreateAdminProduct, createAdminProduct);
router.patch("/:productId", updateAdminProduct);
router.patch("/:productId/approve", approveAdminProduct);
router.patch("/:productId/publish", publishAdminProduct);
router.patch("/:productId/unpublish", unpublishAdminProduct);

export default router;
