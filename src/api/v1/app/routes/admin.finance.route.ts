import { Router } from "express";
import { getAdminFinanceMetrics } from "../controllers/admin.finance.controller";
import { PERMISSIONS } from "../../utils/permissions";
import authorizeAdmin from "../middlewares/authorize.admin";

const router = Router();

router.use(authorizeAdmin([PERMISSIONS.view.earnings]));

router.get("/metrics", getAdminFinanceMetrics);

export default router;
