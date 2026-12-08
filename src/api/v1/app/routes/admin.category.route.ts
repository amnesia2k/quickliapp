import { Router } from "express";
import {
  createOutletCategory,
  getOutletCategory,
} from "../controllers/admin.category.controller";
import { validateCreateAdminCategory } from "../../utils/validators/admin.category.validator";
import { PERMISSIONS } from "../../utils/permissions";
import authorizeAdmin from "../middlewares/authorize.admin";

const router = Router({ mergeParams: true });

router.get(
  "/outlet/:outletId",
  authorizeAdmin([PERMISSIONS.view.products]),
  getOutletCategory,
);
router.post(
  "/outlet/:outletId",
  authorizeAdmin([PERMISSIONS.manage.products]),
  validateCreateAdminCategory,
  createOutletCategory,
);

export default router;
