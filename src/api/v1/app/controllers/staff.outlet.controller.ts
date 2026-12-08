import { Request, Response } from "express";
import OutletsService from "../../services/outlets/outlets.service";
import respond from "../../utils/respond";
import Outlet from "../../models/Outlet.model";

/**
 * Get the outlet assigned to the current staff (staff-facing).
 * Staff can only view their own outlet.
 */
export const getMyOutlet = async (req: Request, res: Response) => {
  const businessId = req.user.businessId;
  const staffOutletId = req.user.outletId;
  if (!staffOutletId) {
    return respond(res, 404, "You are not assigned to any outlet");
  }
  const outlet = await OutletsService.getOutletById(staffOutletId, businessId);
  respond(res, 200, "Your outlet retrieved successfully", outlet);
};

/**
 * Update the outlet assigned to the current staff (staff-facing).
 * Staff can only update their own outlet.
 */
export const updateMyOutlet = async (req: Request, res: Response) => {
  const businessId = req.user.businessId;
  const staffOutletId = req.user.outletId;
  if (!staffOutletId) {
    return respond(res, 403, "You are not assigned to any outlet");
  }
  const { message, outlet } = await OutletsService.updateOutlet(
    staffOutletId,
    businessId,
    req.body,
  );
  respond(res, 200, message, outlet);
};

/**
 * Get all staff assigned to the current staff's outlet.
 * Staff can only view staff for their own outlet.
 */
export const getMyOutletStaff = async (req: Request, res: Response) => {
  const businessId = req.user.businessId;
  const staffOutletId = req.user.outletId;
  if (!staffOutletId) {
    return respond(res, 403, "You are not assigned to any outlet");
  }
  const staffList = await OutletsService.getStaffByOutlet(
    staffOutletId,
    businessId,
    {
      search:
        typeof req.query.search === "string" ? req.query.search : undefined,
    },
  );
  respond(
    res,
    200,
    "Staff list for your outlet retrieved successfully",
    staffList,
  );
};

/**
 * Add a staff to the current staff's outlet.
 * Staff can only add staff to their own outlet.
 */
export const addStaffToMyOutlet = async (req: Request, res: Response) => {
  const businessId = req.user.businessId;
  const staffOutletId = req.user.outletId;
  const { staffId, role } = req.body;
  if (!staffOutletId) {
    return respond(res, 403, "You are not assigned to any outlet");
  }
  const { message, staff } = await OutletsService.addStaffToOutlet(
    businessId,
    staffOutletId,
    staffId,
    role,
  );
  respond(res, 200, message, staff);
};

/**
 * Remove a staff from the current staff's outlet.
 * Staff can only remove staff from their own outlet.
 */
export const removeStaffFromMyOutlet = async (req: Request, res: Response) => {
  const businessId = req.user.businessId;
  const staffOutletId = req.user.outletId;
  const { staffId } = req.body;
  if (!staffOutletId) {
    return respond(res, 403, "You are not assigned to any outlet");
  }
  // Ensure the staff to be removed is actually in this outlet
  // (This check can also be enforced in the service)
  const staffList = await OutletsService.getStaffByOutlet(
    staffOutletId,
    businessId,
  );
  const found = staffList.find((s: any) => s._id.toString() === staffId);
  if (!found) {
    return respond(res, 404, "Staff not found in your outlet");
  }
  const { message, staff } = await OutletsService.removeStaffFromOutlet(
    businessId,
    staffId,
  );
  respond(res, 200, message, staff);
};

/**
 * Get aggregated outlet metrics for a business.
 * @route GET /api/v1/business/:businessId/outlets/metric
 */
export const getOutletMetrics = async (req: Request, res: Response) => {
  const businessId = req.user.businessId;
  const metrics = await OutletsService.getOutletMetrics(businessId);
  respond(res, 200, "Outlet metrics retrieved successfully", metrics);
};

/**
 * Get metrics for a specific outlet.
 * @route GET /api/v1/business/:businessId/outlets/:outletId/metrics
 */
export const getOutletMetricsById = async (req: Request, res: Response) => {
  const businessId = req.user.businessId;
  const outletId = req.user.outletId;
  const metrics = await OutletsService.getOutletMetricsById(
    outletId,
    businessId,
  );
  respond(res, 200, "Outlet metrics retrieved successfully", metrics);
};

export const verifyStaffAssignedToOutlet = async (req, res, next) => {
  const outletId = req.user?.outletId;
  if (!outletId) return respond(res, 200, "Outlet Not assigned!");

  const outlet = await Outlet.findById(outletId);
  if (!outlet?._id)
    return respond(res, 200, "Outlet Not assigned or Not found!");

  next();
};
