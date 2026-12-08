import { Request, Response } from "express";
import OutletsService from "../../services/outlets/outlets.service";
import AdminBusinessService from "../../services/admin/business/admin.business.service";
import respond from "../../utils/respond";

export const getOutletsByBusiness = async (req: Request, res: Response) => {
  const { businessId } = req.params;

  const outlets = await OutletsService.getOutletsByBusiness(businessId);

  respond(res, 200, "Outlets retrieved successfully", outlets);
};

export const getOutletsByBusinessMinified = async (
  req: Request,
  res: Response,
) => {
  const { businessId } = req.params;

  const outlets = await OutletsService.getOutletsByBusinessMinified(
    businessId,
    req.query,
  );

  respond(res, 200, "Outlets retrieved successfully", outlets);
};

export const getAllOutlets = async (req: Request, res: Response) => {
  const filters = {
    status: req.query.status as string,
    online: req.query.online as string,
    search: req.query.search as string,
    businessId: req.query.businessId as string,
  };

  const options = {
    page: req.query.page ? parseInt(req.query.page as string, 10) : 1,
    limit: req.query.limit ? parseInt(req.query.limit as string, 10) : 20,
  };

  const data = await AdminBusinessService.getAllOutlets(filters, options);
  respond(res, 200, "Outlets retrieved successfully", data);
};

export const getOutletDetailsById = async (req: Request, res: Response) => {
  const { id } = req.params;
  const outlet = await AdminBusinessService.getOutletDetailsById(id);
  respond(res, 200, "Outlet details retrieved successfully", outlet);
};

export const updateOutlet = async (req: Request, res: Response) => {
  const { id } = req.params;
  const data = req.body;

  const updatedOutlet = await AdminBusinessService.updateOutlet(data, id);

  respond(res, 200, "Outlet updated successfully", updatedOutlet);
};
