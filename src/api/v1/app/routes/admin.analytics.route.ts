import { Router } from "express";
import {
  getMetrics,
  getPerformance,
  getRevenue,
  getCustomerInsight,
  getDeliveryPerformance,
  exportAnalytics,
} from "../controllers/admin.analytics.controller";

const router = Router({ mergeParams: true });

router.get("/metrics", getMetrics);
router.get("/performance", getPerformance);
router.get("/revenue", getRevenue);
router.get("/customer-insight", getCustomerInsight);
router.get("/delivery-performance", getDeliveryPerformance);
router.get("/export", exportAnalytics);

export default router;
