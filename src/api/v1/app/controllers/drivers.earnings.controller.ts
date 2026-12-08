import { Request, Response } from "express";
import DriverEarningsService from "../../services/drivers/drivers.earnings.service";
import DriverTransactionsService from "../../services/drivertransactions/drivertransactions.service";
import respond from "../../utils/respond";

/**
 * Get transactions for a driver (with filters and pagination)
 * @route GET /api/v1/drivers/earnings/transactions
 */
export const getDriverTransactionStatements = async (
  req: Request,
  res: Response,
) => {
  // Get driverId from authenticated user
  const driverId = req.user?._id;

  const {
    startDate,
    endDate,
    driverTransactionType,
    transactionType,
    status,
    sort,
    page,
    limit,
    reference,
    id,
  } = req.query;

  const params: any = {
    driverId,
  };

  if (startDate) params.startDate = startDate;
  if (endDate) params.endDate = endDate;
  if (driverTransactionType)
    params.driverTransactionType = driverTransactionType;
  if (transactionType) params.transactionType = transactionType;
  if (status) params.status = status;
  if (sort) params.sort = sort;
  if (page) params.page = parseInt(page as string, 10) || 1;
  if (limit) params.limit = parseInt(limit as string, 10) || 20;
  if (reference) params.reference = reference;
  if (id) params.id = id;

  const result =
    await DriverTransactionsService.getDriverTransactionStatements(params);

  respond(res, 200, "Driver transactions fetched successfully.", result);
};

/**
 * Get transaction details by ID or reference for a driver
 * @route GET /api/v1/drivers/earnings/transactions/:id
 */
export const getDriverTransactionByID = async (req: Request, res: Response) => {
  const driverId = req.user?._id;
  const { id } = req.params;

  const transaction = await DriverTransactionsService.getDriverTransactionByID(
    driverId,
    id,
  );

  respond(res, 200, "Driver transaction fetched successfully.", transaction);
};

/**
 * Get driver earnings stats
 * @route GET /api/v1/drivers/earnings/stats
 */
export const getDriverEarningsStats = async (req: Request, res: Response) => {
  const driverId = req.user?._id;

  const stats = await DriverEarningsService.getStats(driverId);

  respond(res, 200, "Driver earnings stats fetched successfully.", stats);
};

/**
 * Request withdrawal OTP for driver
 * @route POST /api/v1/drivers/earnings/withdraw/request
 */
export const requestDriverWithdrawOtp = async (req: Request, res: Response) => {
  const driverId = req.user?._id;
  const { amount } = req.body;

  const result = await DriverEarningsService.requestWithdrawalOtp(driverId, {
    amount,
  });

  respond(res, 200, "OTP sent to driver for withdrawal verification.", result);
};

/**
 * Withdraw funds from driver wallet
 * @route POST /api/v1/drivers/earnings/withdraw
 */
export const withdrawFromDriverWallet = async (req: Request, res: Response) => {
  const driverId = req.user?._id;
  const { amount, otp, bankAccountId } = req.body;

  const result = await DriverEarningsService.withdraw(driverId, {
    amount,
    otp,
    bankAccountId,
  });

  respond(res, 200, "Withdrawal request submitted successfully.", result);
};
