import { Request, Response } from "express";
import UserPromotionsService from "../../services/promotions/userpromotions";
import respond from "../../utils/respond";

export const getReferrals = async (req: Request, res: Response) => {
  const { page = 1, limit = 10 } = req.query;
  const referrals = await UserPromotionsService.getReferrals(req.user._id, {
    page: Number(page),
    limit: Number(limit),
  });
  respond(res, 200, "success", referrals);
};

export const getInfo = async (req: Request, res: Response) => {
  const info = await UserPromotionsService.getInfo(req.user._id);
  respond(res, 200, "success", info);
};

export const getConfig = async (req: Request, res: Response) => {
  const config = await UserPromotionsService.getConfig();
  respond(res, 200, "success", config);
};

export const getPoints = async (req: Request, res: Response) => {
  const { page = 1, limit = 10 } = req.query;
  const points = await UserPromotionsService.getPoints(req.user._id, {
    page: Number(page),
    limit: Number(limit),
  });
  respond(res, 200, "success", points);
};

export const redeemPoints = async (req: Request, res: Response) => {
  const result = await UserPromotionsService.redeemPoints(req.user);
  respond(res, 200, "Points redeemed successfully", result);
};
