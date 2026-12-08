import { Request, Response } from "express";
import bankAccountService from "../../services/bankaccount/bankaccount.service";
import respond from "../../utils/respond";

/**
 * Create a new bank account for an outlet.
 * @route POST /api/v1/business/:businessId/outlets/:outletId/bankaccounts
 */
export const createOutletBankAccount = async (req: Request, res: Response) => {
  const businessId = req.params.businessId;
  const outletId = req.params.outletId;
  const data = req.body;

  // Set ownerId and ownerType for outlet
  const bankAccountData = {
    ...data,
    ownerId: outletId,
    ownerType: "Outlet",
    businessId: businessId,
  };

  const account = await bankAccountService.createBankAccount(bankAccountData);
  respond(res, 201, "Bank account created successfully", account);
};

/**
 * Get all bank accounts for an outlet.
 * @route GET /api/v1/business/:businessId/outlets/:outletId/bankaccounts
 */
export const getOutletBankAccounts = async (req: Request, res: Response) => {
  const { outletId } = req.params;

  // const { search, page, limit } = req.query;

  const accounts = await bankAccountService.getBankAccountsByOwner({
    ownerId: outletId,
    ownerType: "Outlet",
    ...req.query,
  });

  respond(res, 200, "Bank accounts retrieved successfully", accounts);
};

/**
 * Get a single bank account for an outlet.
 * @route GET /api/v1/business/:businessId/outlets/:outletId/bankaccounts/:accountId
 */
export const getOutletBankAccountById = async (req: Request, res: Response) => {
  const accountId = req.params.accountId;
  const account = await bankAccountService.getBankAccountById(accountId);
  respond(res, 200, "Bank account retrieved successfully", account);
};

/**
 * Update a bank account for an outlet.
 * @route PUT /api/v1/business/:businessId/outlets/:outletId/bankaccounts/:accountId
 */
export const updateOutletBankAccount = async (req: Request, res: Response) => {
  const { accountId, ownerId } = req.params;
  const data = req.body;
  const updatedAccount = await bankAccountService.updateBankAccount(
    { accountId, ownerId },
    data,
  );
  respond(res, 200, "Bank account updated successfully", updatedAccount);
};

/**
 * Delete a bank account for an outlet.
 * @route DELETE /api/v1/business/:businessId/outlets/:outletId/bankaccounts/:accountId
 */
export const deleteOutletBankAccount = async (req: Request, res: Response) => {
  const { accountId, ownerId } = req.params;
  const deletedAccount = await bankAccountService.deleteBankAccount(
    accountId,
    ownerId,
  );
  respond(res, 200, "Bank account deleted successfully", deletedAccount);
};
