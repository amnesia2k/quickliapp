import { Request, Response } from "express";
import DriverPromotionsService from "../../services/promotions/userpromotions/driver";
import respond from "../../utils/respond";

export const getDriverReferrals = async (req: Request, res: Response) => {
  const { page = 1, limit = 10 } = req.query;
  const referrals = await DriverPromotionsService.getReferrals(req.user._id, {
    page: Number(page),
    limit: Number(limit),
  });
  respond(res, 200, "success", referrals);
};

export const getInfo = async (req: Request, res: Response) => {
  const info = await DriverPromotionsService.getInfo(req.user._id);
  respond(res, 200, "success", info);
};

export const getConfig = async (req: Request, res: Response) => {
  const config = await DriverPromotionsService.getConfig();
  respond(res, 200, "success", config);
};

export const getPoints = async (req: Request, res: Response) => {
  const { page = 1, limit = 10 } = req.query;
  const points = await DriverPromotionsService.getPoints(req.user._id, {
    page: Number(page),
    limit: Number(limit),
  });
  respond(res, 200, "success", points);
};

export const redeemPoints = async (req: Request, res: Response) => {
  const result = await DriverPromotionsService.redeemPoints(req.user);
  respond(res, 200, "Points redeemed successfully", result);
};
