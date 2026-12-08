import { Router } from "express";
import {
  getMyOutlet,
  updateMyOutlet,
  getMyOutletStaff,
  addStaffToMyOutlet,
  removeStaffFromMyOutlet,
} from "../controllers/staff.outlet.controller";
import { verifyStaffAuthToken } from "../middlewares/auth.middleware";
import {
  validateUpdateMyOutlet,
  validateAddStaffToMyOutlet,
  validateRemoveStaffFromMyOutlet,
} from "../../utils/validators/staff.outlet.validator";
import { authorize } from "../middlewares/authorize";
import { PERMISSIONS } from "@/api/v1/utils/permissions";

const router = Router({ mergeParams: true });

router.use(verifyStaffAuthToken);

router.get("/me", getMyOutlet);

router.get("/staff", authorize([PERMISSIONS.view.staff]), getMyOutletStaff);

router.patch("/", validateUpdateMyOutlet, updateMyOutlet);

router.post(
  "/staff",
  authorize([PERMISSIONS.manage.staff]),
  validateAddStaffToMyOutlet,
  addStaffToMyOutlet,
);

router.delete(
  "/staff",
  authorize([PERMISSIONS.manage.staff]),
  validateRemoveStaffFromMyOutlet,
  removeStaffFromMyOutlet,
);

import metricsRouter from "./staff.outlet.metrics.route";
import orderRouter from "./staff.outlet.orders.routes";
import outletBankAccountRouter from "./staff.outlet.bankaccount.routes";

router.use("/", metricsRouter);
router.use("/orders", orderRouter);
router.use("/bank-accounts", outletBankAccountRouter);

export default router;
