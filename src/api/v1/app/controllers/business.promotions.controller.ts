import { Request, Response } from "express";
import Business from "../../models/Business.model";
import BusinessPromotionsService from "../../services/promotions/userpromotions/business";
import respond from "../../utils/respond";

export const getBusinessReferrals = async (req: Request, res: Response) => {
  const { page = 1, limit = 10 } = req.query;
  const { businessId } = req.params;

  const referrals = await BusinessPromotionsService.getReferrals(businessId, {
    page: Number(page),
    limit: Number(limit),
    referreeType: req.query?.referreeType as string,
  });
  respond(res, 200, "success", referrals);
};

export const getInfo = async (req: Request, res: Response) => {
  const { businessId } = req.params;
  const info = await BusinessPromotionsService.getInfo(businessId);
  respond(res, 200, "success", info);
};

export const getStats = async (req: Request, res: Response) => {
  const { businessId } = req.params;
  const stats = await BusinessPromotionsService.stats(businessId);
  respond(res, 200, "success", stats);
};

export const getConfig = async (req: Request, res: Response) => {
  const config = await BusinessPromotionsService.getConfig();
  respond(res, 200, "success", config);
};

export const getPoints = async (req: Request, res: Response) => {
  const { page = 1, limit = 10 } = req.query;
  const { businessId } = req.params;

  const points = await BusinessPromotionsService.getPoints(businessId, {
    page: Number(page),
    limit: Number(limit),
  });
  respond(res, 200, "success", points);
};

export const redeemPoints = async (req: Request, res: Response) => {
  const { businessId } = req.params;
  const business = await Business.findById(businessId);

  if (!business) {
    return respond(res, 404, "Business not found!", null);
  }

  const result = await BusinessPromotionsService.redeemPoints(business);
  respond(res, 200, "Points redeemed successfully", result);
};
