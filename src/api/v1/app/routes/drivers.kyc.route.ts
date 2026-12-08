import Router from "express";
import {
  kycWebhook,
  startKyc,
  kycWebhookDojah,
} from "../controllers/drivers.kyc.controller";
import { verifyDriverAuthToken } from "../middlewares/auth.middleware";

const router = Router();

router.post("/webhook", kycWebhook);
router.post("/webhook/dojah", kycWebhookDojah);

router.use(verifyDriverAuthToken);

router.post("/start", startKyc);

export default router;
