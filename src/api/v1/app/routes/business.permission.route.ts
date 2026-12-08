import { Router } from "express";
import {
  getRoles,
  getRole,
  updateRole,
  getAllPermissions,
  updateRoles,
} from "../controllers/business.permission.controller";

const router = Router({ mergeParams: true });

// Roles for a business (auto-seeds defaults if empty)
router.get("/", getRoles);
router.get("/permissions", getAllPermissions);
router.put("/", updateRoles);
router.get("/:roleName", getRole);
router.put("/:roleName", updateRole);

export default router;
