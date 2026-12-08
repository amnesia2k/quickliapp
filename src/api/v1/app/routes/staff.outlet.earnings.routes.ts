import { Router } from "express";
import {
  getOutletTransactionStatements,
  getOutletTransactionByID,
  getOutletEarningsStats,
  requestOutletWithdrawOtp,
  withdrawFromOutletWallet,
} from "../controllers/staff.outlet.earnings.controller";
import {
  validateRequestWithdrawOtp,
  validateWithdrawFromWallet,
} from "../../utils/validators/business.outlet.earnings.validators";
import { PERMISSIONS } from "../../utils/permissions";
import authorize from "../middlewares/authorize";

const router = Router({ mergeParams: true });

router.use(authorize([PERMISSIONS.view.earnings]));

router.get("/transactions", getOutletTransactionStatements);
router.get("/transactions/:id", getOutletTransactionByID);
router.get("/stats", getOutletEarningsStats);

router.use(authorize([PERMISSIONS.manage.earnings]));

router.post(
  "/withdraw/request",
  validateRequestWithdrawOtp,
  requestOutletWithdrawOtp,
);
router.post("/withdraw", validateWithdrawFromWallet, withdrawFromOutletWallet);

export default router;
