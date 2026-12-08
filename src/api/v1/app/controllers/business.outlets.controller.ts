import { Request, Response } from "express";
import OutletsService from "../../services/outlets/outlets.service";
import respond from "../../utils/respond";

/**
 * Create a new outlet for a business.
 * @route POST /api/v1/business/:businessId/outlets
 */
export const createOutlet = async (req: Request, res: Response) => {
  const { businessId } = req.params;
  const { message, outlet } = await OutletsService.createOutlet(
    businessId as any,
    req.body,
  );
  respond(res, 201, message, outlet);
};

/**
 * Get all outlets for a business.
 * @route GET /api/v1/business/:businessId/outlets
 */
export const getOutletsByBusiness = async (req: Request, res: Response) => {
  const { businessId } = req.params;

  // const { search, page, limit } = req.query;

  const outlets = await OutletsService.getOutletsByBusiness(businessId, {
    // search: typeof search === "string" ? search : undefined,
    // page: page ? Number(page) : 1,
    // limit: limit ? Number(limit) : 20,
    ...req.query,
  });

  respond(res, 200, "Outlets retrieved successfully", outlets);
};

/**
 * Get a single outlet by its ID for a business.
 * @route GET /api/v1/business/:businessId/outlets/:outletId
 */
export const getOutletById = async (req: Request, res: Response) => {
  const businessId = req.params.businessId;
  const outletId = req.params.outletId;
  const outlet = await OutletsService.getOutletById(outletId, businessId);
  respond(res, 200, "Outlet retrieved successfully", outlet);
};

/**
 * Get aggregated outlet metrics for a business.
 * @route GET /api/v1/business/:businessId/outlets/metric
 */
export const getOutletMetrics = async (req: Request, res: Response) => {
  const businessId = req.params.businessId;
  const metrics = await OutletsService.getOutletMetrics(businessId);
  respond(res, 200, "Outlet metrics retrieved successfully", metrics);
};

/**
 * Get metrics for a specific outlet.
 * @route GET /api/v1/business/:businessId/outlets/:outletId/metrics
 */
export const getOutletMetricsById = async (req: Request, res: Response) => {
  const businessId = req.params.businessId;
  const outletId = req.params.outletId;
  const metrics = await OutletsService.getOutletMetricsById(
    outletId,
    businessId,
  );
  respond(res, 200, "Outlet metrics retrieved successfully", metrics);
};

/**
 * Update an outlet's details.
 * @route PUT /api/v1/business/:businessId/outlets/:outletId
 */
export const updateOutlet = async (req: Request, res: Response) => {
  const businessId = req.params.businessId;
  const outletId = req.params.outletId;
  const { message, outlet } = await OutletsService.updateOutlet(
    outletId,
    businessId,
    req.body,
  );
  respond(res, 200, message, outlet);
};

/**
 * Delete an outlet.
 * @route DELETE /api/v1/business/:businessId/outlets/:outletId
 */
export const deleteOutlet = async (req: Request, res: Response) => {
  const businessId = req.params.businessId;
  const outletId = req.params.outletId;
  const { message, outlet } = await OutletsService.deleteOutlet(
    outletId,
    businessId,
  );
  respond(res, 200, message, outlet);
};

/**
 * Add a staff to an outlet.
 * @route POST /api/v1/business/:businessId/outlets/:outletId/staff
 * @body { staffId: string, role?: string }
 */
export const addStaffToOutlet = async (req: Request, res: Response) => {
  const businessId = req.params.businessId;
  const outletId = req.params.outletId;
  const { staffId, role } = req.body;
  const { message, staff } = await OutletsService.addStaffToOutlet(
    businessId,
    outletId,
    staffId,
    role,
  );
  respond(res, 200, message, staff);
};

/**
 * Remove a staff from an outlet.
 * @route DELETE /api/v1/business/:businessId/outlets/:outletId/staff/:staffId
 */
export const removeStaffFromOutlet = async (req: Request, res: Response) => {
  const businessId = req.params.businessId;
  const staffId = req.params.staffId;
  const { message, staff } = await OutletsService.removeStaffFromOutlet(
    businessId,
    staffId,
  );
  respond(res, 200, message, staff);
};

/**
 * Get all staff assigned to an outlet.
 * @route GET /api/v1/business/:businessId/outlets/:outletId/staff
 */
export const getStaffByOutlet = async (req: Request, res: Response) => {
  const businessId = req.params.businessId;
  const outletId = req.params.outletId;
  const staffList = await OutletsService.getStaffByOutlet(
    outletId,
    businessId,
    {
      search:
        typeof req.query.search === "string" ? req.query.search : undefined,
    },
  );
  respond(res, 200, "Staff list for outlet retrieved successfully", staffList);
};

/**
 * Get all outlets managed by a specific staff member.
 * @route GET /api/v1/business/:businessId/staff/:staffId/outlets
 */
export const getOutletsByManager = async (req: Request, res: Response) => {
  const staffId = req.params.staffId;
  const outlets = await OutletsService.getOutletsByManager(staffId);
  respond(res, 200, "Outlets managed by staff retrieved successfully", outlets);
};

/**
 * Middleware to check if the outlet belongs to the current business (req.business).
 * If not, returns a 401 Unauthorized response.
 * Assumes `verifyBusinessOwnership` has already run and set `req.business`.
 */
export const verifyOutletOwnership = async (
  req: Request,
  res: Response,
  next: () => void,
) => {
  try {
    const outletId = req.params.outletId || req.body.outletId || req.params.id;
    if (!outletId) {
      return respond(res, 400, "Outlet ID is required.");
    }

    // Validate outletId
    if (typeof outletId !== "string") {
      return respond(res, 400, "Invalid outlet ID.");
    }

    // Expect OutletsService.getOutletById(outletId, businessId)
    const outlet = await OutletsService.getOutletById(
      outletId,
      req.business._id,
    );

    if (!outlet) {
      return respond(
        res,
        404,
        "Outlet not found, or This outlet does not belong to your business.",
      );
    }

    // Confirm the outlet really belongs to business (defensive check)
    if (String(outlet.businessId) !== String(req.business._id)) {
      return respond(
        res,
        401,
        "Unauthorized: This outlet does not belong to your business.",
      );
    }

    req.outlet = outlet;
    next();
  } catch (error) {
    console.log(error);
    return respond(res, 500, "Internal server error.");
  }
};

export const exportOutlets = async (req: Request, res: Response) => {
  const { csv, filename } = await OutletsService.exportOutletsAsCSV();
  res.setHeader("Content-Type", "text/csv");
  res.setHeader("Content-Disposition", `attachment; filename="${filename}"`);
  res.status(200).send(csv);
};
