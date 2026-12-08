import { Router } from "express";
import {
  getConfig,
  getInfo,
  getReferrals,
  getPoints,
  redeemPoints,
} from "../controllers/user.promotions.controller";
import { verifyAuthToken } from "../middlewares/auth.middleware";

const router = Router();

router.use(verifyAuthToken);
router.get("/referrals", getReferrals);
router.get("/points", getPoints);
router.post("/points/redeem", redeemPoints);
router.get("/info", getInfo);
router.get("/config", getConfig);

export default router;
