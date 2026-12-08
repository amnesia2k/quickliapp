import { Router } from "express";
import {
  updateBusiness,
  updateBusinessCommission,
} from "../controllers/admin.business.controller";
import { PERMISSIONS } from "../../utils/permissions";
import authorizeAdmin from "../middlewares/authorize.admin";
import {
  validateUpdateBusiness,
  validateUpdateBusinessCommission,
} from "../../utils/validators/admin.business.validator";

const router = Router();

router.patch(
  "/:businessId",
  authorizeAdmin([PERMISSIONS.manage.customers]),
  validateUpdateBusiness,
  updateBusiness,
);

router.patch(
  "/:businessId/commission",
  authorizeAdmin([PERMISSIONS.manage.earnings]),
  validateUpdateBusinessCommission,
  updateBusinessCommission,
);

export default router;
