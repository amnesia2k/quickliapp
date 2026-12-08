import { Router } from "express";
import {
  createOutlet,
  getOutletsByBusiness,
  getOutletMetrics,
  getOutletMetricsById,
  getOutletById,
  updateOutlet,
  deleteOutlet,
  addStaffToOutlet,
  removeStaffFromOutlet,
  getStaffByOutlet,
  getOutletsByManager,
} from "../controllers/business.outlets.controller";
import { verifyVendorAuthToken } from "../middlewares/auth.middleware";
import {
  validateCreateOutlet,
  validateUpdateOutlet,
  validateGetOutletById,
  validateAddStaffToOutlet,
  validateRemoveStaffFromOutlet,
  validateGetStaffByOutlet,
  validateGetOutletsByManager,
} from "../../utils/validators/business.outlet.validator";

const router = Router({ mergeParams: true });

router.use(verifyVendorAuthToken);

// Outlets CRUD
router.post("/", validateCreateOutlet, createOutlet);
router.get("/", getOutletsByBusiness);
router.get("/all/metrics", getOutletMetrics);
router.get("/:outletId/metrics", validateGetOutletById, getOutletMetricsById);
router.get("/:outletId", validateGetOutletById, getOutletById);
router.put("/:outletId", validateUpdateOutlet, updateOutlet);
router.delete("/:outletId", validateGetOutletById, deleteOutlet);

// Staff management for outlets
router.post("/:outletId/staff", validateAddStaffToOutlet, addStaffToOutlet);
router.delete(
  "/:outletId/staff/:staffId",
  validateRemoveStaffFromOutlet,
  removeStaffFromOutlet,
);
router.get("/:outletId/staff", validateGetStaffByOutlet, getStaffByOutlet);

// Outlets managed by a specific staff member
router.get(
  "/:staffId/outlets",
  validateGetOutletsByManager,
  getOutletsByManager,
);

export default router;
