import { Router } from "express";
import { paystackWebhook } from "../controllers/payment.controller";
const router = Router();

// Using Express
router.post("/paystack/webhook", paystackWebhook);

export default router;
