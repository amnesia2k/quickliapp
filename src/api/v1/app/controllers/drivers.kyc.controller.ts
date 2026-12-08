import { Request, Response } from "express";
import DriversKycService from "../../services/drivers/drivers.kyc.service";
import respond from "../../utils/respond";

export const startKyc = async (req: Request, res: Response) => {
  const data = await DriversKycService.startKyc(req.user._id);
  respond(res, 200, "Initiated", data);
};

export const kycWebhook = async (req: Request, res: Response) => {
  const data = await DriversKycService.kycWebhook(req.body);
  respond(res, 200, "Initiated", data);
};

export const kycWebhookDojah = async (req: Request, res: Response) => {
  const data = await DriversKycService.kycWebhookDojah(req.body);
  respond(res, 200, "Initiated", data);
};
