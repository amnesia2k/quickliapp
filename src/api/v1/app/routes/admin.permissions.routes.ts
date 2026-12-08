import { Router } from "express";
import {
  listAdminRoles,
  getAdminRole,
  updateAdminRole,
  updateAdminRoles,
  getAllAdminPermissions,
  getAdminPermissionKeys,
  createAdminRole,
  createAdminPermission,
} from "../controllers/admin.permissions.controller";
import { PERMISSIONS } from "../../utils/permissions";
import authorizeAdmin from "../middlewares/authorize.admin";

const router = Router({ mergeParams: true });

router.use(authorizeAdmin([PERMISSIONS.manage.permissions]));

router.get("/", listAdminRoles);
router.post("/", createAdminRole);
router.get("/permissions", getAllAdminPermissions);
router.post("/permissions", createAdminPermission);
router.get("/permissions/keys", getAdminPermissionKeys);

router.put("/", updateAdminRoles);
router.get("/:roleName", getAdminRole);
router.put("/:roleName", updateAdminRole);

export default router;
