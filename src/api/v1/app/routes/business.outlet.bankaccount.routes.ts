import { Router } from "express";
import {
  createOutletBankAccount,
  getOutletBankAccounts,
  getOutletBankAccountById,
  updateOutletBankAccount,
  deleteOutletBankAccount,
} from "../controllers/bussiness.outlets.bankaccounts.controller";
// import validators here if you have any, e.g.:
import {
  validateCreateBankAccount,
  validateGetBankAccountById,
  validateUpdateBankAccount,
  validateDeleteBankAccount,
} from "../../utils/validators/business.outlet.bankaccount.validator";

const router = Router({ mergeParams: true });

// All routes require vendor authentication
// router.use(verifyVendorAuthToken);

// Create a new bank account for an outlet
router.post("/", validateCreateBankAccount, createOutletBankAccount);

// Get all bank accounts for an outlet
router.get("/", getOutletBankAccounts);

// Get a single bank account for an outlet
router.get("/:accountId", validateGetBankAccountById, getOutletBankAccountById);

// Update a bank account for an outlet
router.put("/:accountId", validateUpdateBankAccount, updateOutletBankAccount);

// Delete a bank account for an outlet
router.delete(
  "/:accountId",
  validateDeleteBankAccount,
  deleteOutletBankAccount,
);

export default router;
