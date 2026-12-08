import { Request, Response } from "express";
import AdminAccountsService from "../../services/admin/admin.accounts.service";
import respond from "../../utils/respond";

export const deactivateAccount = async (req: Request, res: Response) => {
  const { accountId } = req.params;

  const account = await AdminAccountsService.deactivateEntity(accountId);

  respond(res, 200, "Account deactivated successfully", account);
};

export const reactivateAccount = async (req: Request, res: Response) => {
  const { accountId } = req.params;

  const account = await AdminAccountsService.reactivateEntity(accountId);

  respond(res, 200, "Account reactivated successfully", account);
};
