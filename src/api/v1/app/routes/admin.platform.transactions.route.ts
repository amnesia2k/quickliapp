import { Router } from "express";
import {
  getPlatformTransactions,
  getPlatformTransactionsById,
  exportPlatformTransactionsAsCSV,
} from "../controllers/admin.platform.transactions.controller";
import { PERMISSIONS } from "../../utils/permissions";
import authorizeAdmin from "../middlewares/authorize.admin";

const router = Router({ mergeParams: true });

router.use(authorizeAdmin([PERMISSIONS.view.earnings]));

router.get("/transactions/export", exportPlatformTransactionsAsCSV);
router.get("/transactions", getPlatformTransactions);
router.get("/transactions/:transactionId", getPlatformTransactionsById);

export default router;
