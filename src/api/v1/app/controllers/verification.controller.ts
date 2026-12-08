import { Request, Response } from "express";
import VerificationService from "../../services/verification/verification.service";
import respond from "../../utils/respond";

export const listBanks = async (req: Request, res: Response) => {
  const banks = await VerificationService.listBanks();
  respond(res, 200, "Banks retrieved successfully", banks);
};

export const resolveAccountDetails = async (req: Request, res: Response) => {
  const accountDetails = await VerificationService.resolveAccountDetails(
    req.body,
  );
  respond(res, 200, "Account details resolved successfully", accountDetails);
};
