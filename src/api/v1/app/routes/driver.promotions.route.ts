import { Router } from "express";
import {
  getConfig,
  getInfo,
  getDriverReferrals,
  getPoints,
  redeemPoints,
} from "../controllers/driver.promotions.controller";

const router = Router();

router.get("/referrals", getDriverReferrals);
router.get("/points", getPoints);
router.post("/points/redeem", redeemPoints);
router.get("/info", getInfo);
router.get("/config", getConfig);

export default router;
