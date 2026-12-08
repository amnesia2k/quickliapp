import { Request, Response } from "express";
import AdminAccountsService from "../../services/admin/admin.accounts.service";
import respond from "../../utils/respond";
import AdminPlatformTransactionsService from "../../services/admin/platform/admin.platform.transactions.service";

export const getPlatformTransactions = async (req: Request, res: Response) => {
  const {
    page,
    limit,
    transactionType,
    userTransactionType,
    status,
    startDate,
    endDate,
  } = req.query;

  const params = {
    page: page ? Number(page) : undefined,
    limit: limit ? Number(limit) : undefined,
    transactionType: transactionType as any,
    userTransactionType: userTransactionType as any,
    status: status as any,
    startDate: startDate as string | undefined,
    endDate: endDate as string | undefined,
  };

  const result =
    await AdminPlatformTransactionsService.getPlatformTransactions(params);

  respond(res, 200, "Platform transactions fetched successfully", result);
};

export const getPlatformTransactionsById = async (
  req: Request,
  res: Response,
) => {
  const { transactionId } = req.params;

  const result =
    await AdminPlatformTransactionsService.getPlatformTransactionsById(
      transactionId,
    );

  respond(res, 200, "Platform transaction fetched successfully", result);
};

export const exportPlatformTransactionsAsCSV = async (
  _req: Request,
  res: Response,
) => {
  const { csv, filename } =
    await AdminPlatformTransactionsService.exportPlatformTransactionsAsCSV();
  res.setHeader("Content-Type", "text/csv");
  res.setHeader("Content-Disposition", `attachment; filename="${filename}"`);
  res.status(200).send(csv);
};
