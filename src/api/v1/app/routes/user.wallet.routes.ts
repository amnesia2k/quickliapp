import { Router } from "express";

import {
  getWallet,
  initiateWalletDeposit,
} from "../controllers/user.wallet.controller";
import { validateTopupWallet } from "../../utils/validators/user.wallet.validator";

// You can add validators here if needed in the future

const router = Router();

// Get wallet for a user (user-facing)
router.get("/", getWallet);

// Top up wallet (user-facing)
router.post("/deposit", validateTopupWallet, initiateWalletDeposit);

import transactionsRouter from "./user.wallets.transactions.routes";
router.use("/transactions", transactionsRouter);

export default router;
