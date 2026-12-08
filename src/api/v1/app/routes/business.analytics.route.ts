import { Router } from "express";
import { getAnalytics } from "../controllers/business.analytics.controller";
import { validateBusinessAnalytics } from "@/api/v1/utils/validators/analytics.validator";

const router = Router({ mergeParams: true });

router.get("/", validateBusinessAnalytics, getAnalytics);

export default router;
