import { Request, Response } from "express";
import AdvertService from "../../services/promos/advert.service";
import respond from "../../utils/respond";

export const createAdvert = async (req: Request, res: Response) => {
  const data = {
    ...req.body,
  };
  const advert = await AdvertService.createAdvert(data);
  respond(res, 201, "Advert created successfully", advert);
};

export const getAllAdverts = async (req: Request, res: Response) => {
  const page = req.query.page ? parseInt(req.query.page as string, 10) : 1;
  const limit = req.query.limit ? parseInt(req.query.limit as string, 10) : 20;

  const adverts = await AdvertService.getAllAdverts(page, limit);
  respond(res, 200, "Adverts retrieved successfully", adverts);
};

export const deleteAllAdverts = async (req: Request, res: Response) => {
  const result = await AdvertService.deleteAllAdverts();
  respond(res, 200, "All adverts deleted successfully", result);
};
