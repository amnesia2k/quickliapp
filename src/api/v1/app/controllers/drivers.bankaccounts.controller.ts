import { Request, Response } from "express";
import respond from "../../utils/respond";
import DriversBankaccountService from "../../services/drivers/drivers.bankaccounts.service";

export const createDriverBankAccount = async (req: Request, res: Response) => {
  const { message, account } =
    await DriversBankaccountService.createDriverBankAccount(
      req.user._id,
      req.body,
    );
  respond(res, 201, message, account);
};

export const getDriverBankAccounts = async (req: Request, res: Response) => {
  const { message, accounts } =
    await DriversBankaccountService.getDriverBankAccounts(req.user._id);
  respond(res, 200, message, accounts);
};

export const getDriverBankAccountById = async (req: Request, res: Response) => {
  const { message, account } =
    await DriversBankaccountService.getDriverBankAccountById(
      req.params.accountId,
    );
  respond(res, 200, message, account);
};

export const updateDriverBankAccount = async (req: Request, res: Response) => {
  const { accountId } = req.params;
  const { message, account } =
    await DriversBankaccountService.updateDriverBankAccount(
      req.user._id,
      accountId,
      req.body,
    );
  respond(res, 200, message, account);
};

export const deleteDriverBankAccount = async (req: Request, res: Response) => {
  const { accountId } = req.params;
  const { message, account } =
    await DriversBankaccountService.deleteDriverBankAccount(
      req.user._id,
      accountId,
    );
  respond(res, 200, message, account);
};
