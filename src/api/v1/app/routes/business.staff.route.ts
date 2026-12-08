import { Router } from "express";
import {
  inviteStaff,
  getStaffList,
  getStaffById,
  updateStaff,
  removeStaff,
  deactivateStaff,
} from "../controllers/business.staff.controller";
import {
  verifyAuthToken,
  verifyRefreshAuthStateByTokenQuery,
  verifyStaffAuthToken,
  verifyVendorAuthToken,
} from "../middlewares/auth.middleware";
import {
  validateInviteStaff,
  validateLoginStaff,
  validateRequestStaffPasswordReset,
  validateResetStaffPassword,
  validateGetStaffList,
  validateGetStaffById,
  validateUpdateStaff,
  validateRemoveStaff,
  validateRefreshStaffAuthToken,
  validateUpdateStaffBusiness,
} from "../../utils/validators/staff.validator";

const router = Router({ mergeParams: true });

router.use(verifyVendorAuthToken);

router.post("/auth/invite", validateInviteStaff, inviteStaff);
router.get("/", validateGetStaffList, getStaffList);
router.get("/:staffId", validateGetStaffById, getStaffById);
router.patch("/:staffId", validateUpdateStaffBusiness, updateStaff);
router.delete("/:staffId", validateRemoveStaff, removeStaff);
router.patch("/:staffId/deactivate", deactivateStaff);

export default router;
