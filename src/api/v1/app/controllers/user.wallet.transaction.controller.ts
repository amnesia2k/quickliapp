import { Request, Response } from "express";
import TransactionService from "../../services/transactions/transactions.services";
import respond from "../../utils/respond";

/**
 * Get transaction statements for a user (user-facing)
 * @route GET /api/v1/user/transactions/statements
 */
export const getUserTransactionStatements = async (
  req: Request,
  res: Response,
) => {
  const userId = req.user._id;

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
  } = req.query;

  const params: any = {
    userId,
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

  const result = await TransactionService.getTransactionStatements(params);
  respond(res, 200, "Transaction statements fetched successfully.", result);
};

/**
 * Get transaction details by ID or reference for a user (user-facing)
 * @route GET /api/v1/user/transactions/:reference
 */
export const getUserTransactionByID = async (req: Request, res: Response) => {
  const userId = req.user._id;
  const { reference } = req.params;

  const transaction = await TransactionService.getTransactionByID(
    userId,
    reference,
  );
  respond(res, 200, "Transaction fetched successfully.", transaction);
};
