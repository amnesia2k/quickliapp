import { Router } from "express";
import {
  getConfig,
  getInfo,
  getBusinessReferrals,
  getPoints,
  redeemPoints,
  getStats,
} from "../controllers/business.promotions.controller";

const router = Router({
  mergeParams: true,
});

router.get("/referrals", getBusinessReferrals);
router.get("/points", getPoints);
router.post("/points/redeem", redeemPoints);
router.get("/info", getInfo);
router.get("/config", getConfig);
router.get("/stats", getStats);

export default router;
