import { Request, Response } from "express";
import CategoryService from "../../services/category/category.service";
import respond from "../../utils/respond";

export const createOutletCategory = async (req: Request, res: Response) => {
  const outletId = req.params.outletId || req.body.outletId;
  const category = await CategoryService.createCategory(outletId, req.body);
  respond(res, 201, "Category created successfully.", category);
};

export const getOutletCategory = async (req: Request, res: Response) => {
  const outletId = req.params.outletId || req.body.outletId;
  const category = await CategoryService.getCategories(outletId);
  respond(res, 201, "Category created successfully.", category);
};
