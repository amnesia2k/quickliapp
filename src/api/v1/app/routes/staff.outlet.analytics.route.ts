import { Router } from "express";
import { validateStaffOutletAnalytics } from "@/api/v1/utils/validators/analytics.validator";
import { getAnalytics } from "../controllers/staff.outlet.analytics.controller";

const router = Router({ mergeParams: true });

router.get("/", validateStaffOutletAnalytics, getAnalytics);

export default router;
