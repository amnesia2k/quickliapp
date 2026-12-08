import { Router } from "express";
import {
  createDriverBankAccount,
  getDriverBankAccounts,
  getDriverBankAccountById,
  updateDriverBankAccount,
  deleteDriverBankAccount,
} from "../controllers/drivers.bankaccounts.controller";
import {
  validateCreateBankAccount,
  validateGetBankAccountById,
  validateUpdateBankAccount,
  validateDeleteBankAccount,
} from "../../utils/validators/driver.bankaccount.validator";

const router = Router({ mergeParams: true });

// Create a new bank account for a driver
router.post("/", validateCreateBankAccount, createDriverBankAccount);

// Get all bank accounts for a driver
router.get("/", getDriverBankAccounts);

// Get a single bank account for a driver
router.get("/:accountId", validateGetBankAccountById, getDriverBankAccountById);

// Update a bank account for a driver
router.put("/:accountId", validateUpdateBankAccount, updateDriverBankAccount);

// Delete a bank account for a driver
router.delete(
  "/:accountId",
  validateDeleteBankAccount,
  deleteDriverBankAccount,
);

export default router;
