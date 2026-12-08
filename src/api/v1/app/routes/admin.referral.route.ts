import { Router } from "express";
import {
  listAllReferrals,
  getReferralDetails,
  exportReferralsAsCSV,
  getReferralMetrics,
  getRecentActivity,
  getReferralTrends,
  getMonthlyRevenue,
  getAnalyticsMetrics,
  getAnalyticsUserPerformance,
  getAnalyticsLeaderboard,
  getAnalyticsCharts,
  listPrograms,
  getProgramDetails,
} from "@/api/v1/app/controllers/admin.referral.controller";
import { PERMISSIONS } from "@/api/v1/utils/permissions";
import authorizeAdmin from "@/api/v1/app/middlewares/authorize.admin";

const router = Router({ mergeParams: true });

router.use(authorizeAdmin([PERMISSIONS.view.customers]));

router.get("/metrics", getReferralMetrics);
router.get("/analytics/metrics", getAnalyticsMetrics);
router.get("/analytics/user-performance", getAnalyticsUserPerformance);
router.get("/analytics/leaderboard", getAnalyticsLeaderboard);
router.get("/analytics/charts", getAnalyticsCharts);
router.get("/activity", getRecentActivity);
router.get("/referral-trends", getReferralTrends);
router.get("/referral-revenue", getMonthlyRevenue);
router.get("/programs", listPrograms);
router.get("/program-details", getProgramDetails);
router.get("/", listAllReferrals);
router.get("/export", exportReferralsAsCSV);
router.get("/:id", getReferralDetails);

export default router;
