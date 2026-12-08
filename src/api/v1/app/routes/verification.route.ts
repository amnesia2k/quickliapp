import { Router } from "express";
import {
  listBanks,
  resolveAccountDetails,
} from "../controllers/verification.controller";
import { validateResolveAccountDetails } from "../../utils/validators/verification.validator";

const router = Router();

router.get("/banks", listBanks);
router.post(
  "/banks/resolve",
  validateResolveAccountDetails,
  resolveAccountDetails,
);

export default router;
