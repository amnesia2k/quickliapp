import { Request, Response } from "express";
import AdminUserTransactionsService from "../../services/admin/finance/admin.user.transactions.service";
import AdminDriverTransactionsService from "../../services/admin/finance/admin.driver.transactions.service";
import AdminVendorTransactionsService from "../../services/admin/finance/admin.vendor.transactions.service";
// import AdminFinanceMetricsService from "../../services/admin/finance/admin.finance.metrics.service";
import AdminFinanceMetricsService, {
  AdminFinancePeriod,
} from "../../services/admin/finance/admin.finance.metrics.service";
import respond from "../../utils/respond";

export const getRefundMetrics = async (req: Request, res: Response) => {
  const metrics = await AdminUserTransactionsService.getRefundMetrics();
  respond(res, 200, "Refund metrics fetched successfully.", metrics);
};

export const getPendingRefundRequests = async (req: Request, res: Response) => {
  const { page, limit, sort } = req.query;

  const params: any = {};
  if (page) params.page = parseInt(page as string, 10) || 1;
  if (limit) params.limit = parseInt(limit as string, 10) || 20;
  if (sort) params.sort = sort;

  const result =
    await AdminUserTransactionsService.getPendingRefundRequests(params);
  respond(res, 200, "Pending refund requests fetched successfully.", result);
};

export const approveRefund = async (req: Request, res: Response) => {
  const { orderId } = req.params;
  const { reason, supportTicketId } = req.body || {};

  const result = await AdminUserTransactionsService.approveRefund(orderId, {
    reason,
    supportTicketId,
  });

  respond(res, 200, "Refund approved successfully.", result);
};

export const getAdminUserTransactionStatements = async (
  req: Request,
  res: Response,
) => {
  const {
    startDate,
    endDate,
    transactionType,
    type,
    status,
    search,
    sort,
    page,
    limit,
  } = req.query;

  const params: any = {};

  if (startDate) params.startDate = startDate;
  if (endDate) params.endDate = endDate;
  if (transactionType) params.transactionType = transactionType;
  if (type) params.userTransactionType = type;
  if (status) params.status = status;
  if (search) params.search = search;
  if (sort) params.sort = sort;
  if (page) params.page = parseInt(page as string) || 1;
  if (limit) params.limit = parseInt(limit as string) || 20;

  const result =
    await AdminUserTransactionsService.getAdminUserTransactionStatements(
      params,
    );
  respond(res, 200, "Transaction statements fetched successfully.", result);
};

export const getAdminUserTransactionByID = async (
  req: Request,
  res: Response,
) => {
  const { id } = req.params;

  const transaction =
    await AdminUserTransactionsService.getAdminUserTransactionByID(id);
  respond(res, 200, "Transaction fetched successfully.", transaction);
};

export const getAdminDriverTransactionStatements = async (
  req: Request,
  res: Response,
) => {
  const {
    startDate,
    endDate,
    transactionType,
    type,
    status,
    search,
    sort,
    page,
    limit,
  } = req.query;

  const params: any = {};

  if (startDate) params.startDate = startDate;
  if (endDate) params.endDate = endDate;
  if (transactionType) params.transactionType = transactionType;
  if (type) params.driverTransactionType = type;
  if (status) params.status = status;
  if (search) params.search = search;
  if (sort) params.sort = sort;
  if (page) params.page = parseInt(page as string, 10) || 1;
  if (limit) params.limit = parseInt(limit as string, 10) || 20;

  const result =
    await AdminDriverTransactionsService.getAdminDriverTransactionStatements(
      params,
    );

  respond(res, 200, "Driver transactions fetched successfully.", result);
};

export const getAdminDriverTransactionByID = async (
  req: Request,
  res: Response,
) => {
  const { id } = req.params;

  const transaction =
    await AdminDriverTransactionsService.getAdminDriverTransactionByID(id);

  respond(res, 200, "Driver transaction fetched successfully.", transaction);
};

export const withholdDriverTransaction = async (
  req: Request,
  res: Response,
) => {
  const { id } = req.params;

  const transaction = await AdminDriverTransactionsService.withHoldPayout(id);

  respond(res, 200, "Driver transaction withheld successfully.", transaction);
};

export const approvePayout = async (req: Request, res: Response) => {
  const { id } = req.params;

  const transaction = await AdminDriverTransactionsService.approvePayout(id);

  respond(
    res,
    200,
    "Withhold removed from driver transaction successfully.",
    transaction,
  );
};

export const getAdminVendorTransactionStatements = async (
  req: Request,
  res: Response,
) => {
  const {
    startDate,
    endDate,
    transactionType,
    type,
    status,
    sort,
    page,
    limit,
  } = req.query;

  const params: any = {};

  if (startDate) params.startDate = startDate;
  if (endDate) params.endDate = endDate;
  if (transactionType) params.transactionType = transactionType;
  if (type === "withdrawal" ? "" : type) params.userTransactionType = type;
  if (status) params.status = status;
  if (sort) params.sort = sort;
  if (page) params.page = parseInt(page as string) || 1;
  if (limit) params.limit = parseInt(limit as string) || 20;

  const result =
    await AdminVendorTransactionsService.getAdminVendorTransactionStatements(
      params,
    );

  respond(res, 200, "Vendor transactions fetched successfully.", result);
};

export const getAdminVendorTransactionByID = async (
  req: Request,
  res: Response,
) => {
  const { id } = req.params;

  const transaction =
    await AdminVendorTransactionsService.getAdminVendorTransactionByID(id);

  respond(res, 200, "Vendor transaction fetched successfully.", transaction);
};

export const withholdVendorTransaction = async (
  req: Request,
  res: Response,
) => {
  const { id } = req.params;

  const transaction = await AdminVendorTransactionsService.withHoldPayout(id);

  respond(res, 200, "Vendor transaction withheld successfully.", transaction);
};

export const approveVendorPayout = async (req: Request, res: Response) => {
  const { id } = req.params;

  const transaction = await AdminVendorTransactionsService.approvePayout(id);

  respond(
    res,
    200,
    "Withhold removed from vendor transaction successfully.",
    transaction,
  );
};

export const getAdminFinanceMetrics = async (req: Request, res: Response) => {
  // const metrics = await AdminFinanceMetricsService.getFinanceMetrics();
  // respond(res, 200, "Finance metrics fetched successfully.", metrics);
  const { period } = req.query;
  const normalizedPeriod: AdminFinancePeriod | undefined = (() => {
    const allowedPeriods: AdminFinancePeriod[] = [
      "today",
      "week",
      "month",
      "year",
      "all",
    ];

    if (typeof period === "string") {
      return allowedPeriods.includes(period as AdminFinancePeriod)
        ? (period as AdminFinancePeriod)
        : undefined;
    }

    if (Array.isArray(period)) {
      return period.find((value): value is AdminFinancePeriod =>
        allowedPeriods.includes(value as AdminFinancePeriod),
      );
    }

    return undefined;
  })();

  const metrics = await AdminFinanceMetricsService.getFinanceMetrics({
    period: normalizedPeriod,
  });
  respond(res, 200, "Finance metrics fetched successfully.", metrics);
};

export const exportUserTransactionsAsCSV = async (
  _req: Request,
  res: Response,
) => {
  const { csv, filename } =
    await AdminUserTransactionsService.exportUserTransactionsAsCSV();
  res.setHeader("Content-Type", "text/csv");
  res.setHeader("Content-Disposition", `attachment; filename="${filename}"`);
  res.status(200).send(csv);
};

export const exportDriverTransactionsAsCSV = async (
  _req: Request,
  res: Response,
) => {
  const { csv, filename } =
    await AdminDriverTransactionsService.exportDriverTransactionsAsCSV();
  res.setHeader("Content-Type", "text/csv");
  res.setHeader("Content-Disposition", `attachment; filename="${filename}"`);
  res.status(200).send(csv);
};

export const exportVendorTransactionsAsCSV = async (
  _req: Request,
  res: Response,
) => {
  const { csv, filename } =
    await AdminVendorTransactionsService.exportVendorTransactionsAsCSV();
  res.setHeader("Content-Type", "text/csv");
  res.setHeader("Content-Disposition", `attachment; filename="${filename}"`);
  res.status(200).send(csv);
};

export const adjustUserBalance = async (req: Request, res: Response) => {
  const { userId } = req.params;
  const { amount, transactionDirection, description } = req.body;

  const result = await AdminUserTransactionsService.adjustUserBalance(
    userId,
    amount,
    transactionDirection,
    description,
  );

  respond(res, 200, "User balance adjusted successfully.", result);
};

export const partialRefundUser = async (req: Request, res: Response) => {
  const { orderId } = req.params;
  const { amount, reason, transactionType } = req.body;

  const result = await AdminUserTransactionsService.partialRefundUser({
    orderId,
    amount,
    reason,
    transactionType,
  });

  respond(res, 200, "Partial refund processed successfully.", result);
};

export const adjustVendorPayout = async (req: Request, res: Response) => {
  const { transactionId } = req.params;
  const { amount, reason, transactionType } = req.body;

  const result = await AdminVendorTransactionsService.adjustVendorPayout({
    transactionId,
    amount,
    reason,
    transactionType,
  });

  respond(res, 200, "Vendor payout adjusted successfully.", result);
};
