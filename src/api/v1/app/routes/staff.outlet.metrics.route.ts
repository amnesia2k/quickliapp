import { Router } from "express";
import {
  getOutletMetrics,
  getOutletMetricsById,
} from "../controllers/staff.outlet.controller";

const router = Router({ mergeParams: true });

// Outlets ratings and reviews endpoints
router.get("/all/metrics", getOutletMetrics);
router.get("/metrics", getOutletMetricsById);

export default router;
