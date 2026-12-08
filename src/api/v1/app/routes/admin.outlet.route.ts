import { Router } from "express";
import {
  getAllOutlets,
  getOutletDetailsById,
  getOutletsByBusiness,
  updateOutlet,
} from "../controllers/admin.outlet.controller";
import { validateAdminUpdateOutlet } from "../../utils/validators/admin.outlet.validator";
import { exportOutlets } from "../controllers/business.outlets.controller";
import { PERMISSIONS } from "../../utils/permissions";
import authorizeAdmin from "../middlewares/authorize.admin";

const router = Router({ mergeParams: true });

router.get("/", authorizeAdmin([PERMISSIONS.view.customers]), getAllOutlets);
router.get(
  "/export",
  authorizeAdmin([PERMISSIONS.view.customers]),
  exportOutlets,
);
router.get(
  "/business/:businessId",
  authorizeAdmin([PERMISSIONS.view.customers]),
  getOutletsByBusiness,
);
router.get(
  "/:id",
  authorizeAdmin([PERMISSIONS.view.customers]),
  getOutletDetailsById,
);

router.patch(
  "/:id",
  authorizeAdmin([PERMISSIONS.manage.customers]),
  validateAdminUpdateOutlet,
  updateOutlet,
);

export default router;
