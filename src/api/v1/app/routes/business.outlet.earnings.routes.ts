import { Router } from "express";
import {
  getOutletTransactionStatements,
  getOutletTransactionByID,
  getOutletEarningsStats,
  requestOutletWithdrawOtp,
  withdrawFromOutletWallet,
} from "../controllers/business.outlet.earnings.controller";
import {
  validateRequestWithdrawOtp,
  validateWithdrawFromWallet,
} from "../../utils/validators/business.outlet.earnings.validators";

const router = Router({ mergeParams: true });

router.get("/transactions", getOutletTransactionStatements);
router.get("/transactions/:id", getOutletTransactionByID);
router.get("/stats", getOutletEarningsStats);
router.post(
  "/withdraw/request",
  validateRequestWithdrawOtp,
  requestOutletWithdrawOtp,
);
router.post("/withdraw", validateWithdrawFromWallet, withdrawFromOutletWallet);

export default router;
