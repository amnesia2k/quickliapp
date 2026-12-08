import { Router } from "express";
import {
  getDriverTransactionStatements,
  getDriverTransactionByID,
  getDriverEarningsStats,
  requestDriverWithdrawOtp,
  withdrawFromDriverWallet,
} from "../controllers/drivers.earnings.controller";
import {
  validateRequestWithdrawOtp,
  validateWithdrawFromWallet,
} from "../../utils/validators/drivers.earnings.validators";

const router = Router({ mergeParams: true });

router.get("/transactions", getDriverTransactionStatements);
router.get("/transactions/:id", getDriverTransactionByID);
router.get("/stats", getDriverEarningsStats);
router.post(
  "/withdraw/request",
  validateRequestWithdrawOtp,
  requestDriverWithdrawOtp,
);
router.post("/withdraw", validateWithdrawFromWallet, withdrawFromDriverWallet);

export default router;
