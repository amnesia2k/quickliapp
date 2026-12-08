import { Router } from "express";
import { getAnalytics } from "../controllers/business.outlet.analytics.controller";
import { validateOutletAnalytics } from "@/api/v1/utils/validators/analytics.validator";

const router = Router({ mergeParams: true });

router.get("/", validateOutletAnalytics, getAnalytics);

export default router;
