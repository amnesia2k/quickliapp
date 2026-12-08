import { Router } from "express";
import {
  getUserTransactionByID,
  getUserTransactionStatements,
} from "../controllers/user.wallet.transaction.controller";

const router = Router();

router.get("/statement", getUserTransactionStatements);
router.get("/:reference", getUserTransactionByID);

export default router;
