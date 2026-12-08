import { Request, Response } from "express";
import PaymentService from "../../services/payment/payment.service";

export const paystackWebhook = async (req: Request, res: Response) => {
  await PaymentService.paystackWebhook(
    req.body,
    req.headers["x-paystack-signature"] as string,
  );

  res.status(200).send();
};
