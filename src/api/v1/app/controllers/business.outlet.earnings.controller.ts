import { Request, Response } from "express";
import OutletEarningsService from "../../services/outlets/outlets.earnings.service";
import VendorTransactionsService from "../../services/vendortransactions/vendortransactions.service";
import respond from "../../utils/respond";

/**
 * Get transactions for an outlet (with filters and pagination)
 * @route GET /api/v1/business/:businessId/outlets/:outletId/earnings/transactions
 */
export const getOutletTransactionStatements = async (
  req: Request,
  res: Response,
) => {
  const { outletId } = req.params;

  const {
    startDate,
    endDate,
    userTransactionType,
    transactionType,
    status,
    sort,
    page,
    limit,
    reference,
    id,
    search,
  } = req.query;

  const params: any = {
    ownerId: outletId,
  };

  if (startDate) params.startDate = startDate;
  if (endDate) params.endDate = endDate;
  if (userTransactionType) params.userTransactionType = userTransactionType;
  if (transactionType) params.transactionType = transactionType;
  if (status) params.status = status;
  if (sort) params.sort = sort;
  if (page) params.page = parseInt(page as string) || 1;
  if (limit) params.limit = parseInt(limit as string) || 20;
  if (reference) params.reference = reference;
  if (id) params.id = id;
  if (search) params.search = search;

  const result =
    await VendorTransactionsService.getVendorTransactionStatements(params);

  respond(res, 200, "Outlet transactions fetched successfully.", result);
};

/**
 * Get transaction details by ID or reference for an outlet
 * @route GET /api/v1/business/:businessId/outlets/:outletId/earnings/transactions/:id
 */
export const getOutletTransactionByID = async (req: Request, res: Response) => {
  const { outletId } = req.params;
  const { id } = req.params;

  const transaction = await VendorTransactionsService.getVendorTransactionByID(
    outletId,
    id,
  );

  respond(res, 200, "Outlet transaction fetched successfully.", transaction);
};

/**
 * Get outlet earnings stats
 * @route GET /api/v1/business/:businessId/outlets/:outletId/earnings/stats
 */
export const getOutletEarningsStats = async (req: Request, res: Response) => {
  const { businessId, outletId } = req.params;

  const stats = await OutletEarningsService.getStats(businessId, outletId);

  respond(res, 200, "Outlet earnings stats fetched successfully.", stats);
};

/**
 * Request withdrawal OTP for outlet
 * @route POST /api/v1/business/:businessId/outlets/:outletId/earnings/withdraw/request
 */
export const requestOutletWithdrawOtp = async (req: Request, res: Response) => {
  const { outletId } = req.params;
  const { amount } = req.body;

  const result = await OutletEarningsService.requestWithdrawalOtp(outletId, {
    amount,
  });

  respond(
    res,
    200,
    "OTP sent to outlet email for withdrawal verification.",
    result,
  );
};

/**
 * Withdraw funds from outlet wallet
 * @route POST /api/v1/business/:businessId/outlets/:outletId/earnings/withdraw
 */
export const withdrawFromOutletWallet = async (req: Request, res: Response) => {
  const { outletId } = req.params;
  const { amount, otp, bankAccountId } = req.body;

  const result = await OutletEarningsService.withdraw(outletId, {
    amount,
    otp,
    bankAccountId,
  });

  respond(res, 200, "Withdrawal request submitted successfully.", result);
};
