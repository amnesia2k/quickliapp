import { Request, Response } from "express";
import AdminBusinessService from "../../services/admin/business/admin.business.service";
import respond from "../../utils/respond";

/**
 * List all businesses with filters and pagination for admin.
 * Accepts query params for filters: status, kycStatus, businessType, businessCategory, country, search, page, limit.
 */
export const listBusinesses = async (req: Request, res: Response) => {
  const filters: any = {
    status: req.query.status,
    kycStatus: req.query.kycStatus,
    businessType: req.query.businessType,
    businessCategory: req.query.businessCategory,
    country: req.query.country,
    location:
      typeof req.query.location === "string" ? req.query.location : undefined,
    dateJoined:
      typeof req.query.dateJoined === "string"
        ? req.query.dateJoined
        : undefined,
    hasProducts: req.query.hasProducts,
    search: typeof req.query.search === "string" ? req.query.search : undefined,
  };
  const options = {
    page: req.query.page ? parseInt(req.query.page as string, 10) : 1,
    limit: req.query.limit ? parseInt(req.query.limit as string, 10) : 20,
  };

  const data = await AdminBusinessService.listBusinesses(filters, options);
  respond(res, 200, "Businesses retrieved successfully", data);
};

export const listBusinessesMinified = async (req: Request, res: Response) => {
  const filters: any = {
    search: typeof req.query.search === "string" ? req.query.search : undefined,
  };

  const data = await AdminBusinessService.listBusinessesMinified(filters);
  respond(res, 200, "Businesses retrieved successfully", data);
};

/**
 * Approve KYC for a business (admin-only).
 * businessId in req.params.businessId
 */
export const verifyBusiness = async (req: Request, res: Response) => {
  const businessId = req.params.businessId || req.body.businessId;
  const business = await AdminBusinessService.verifyBusiness(businessId);
  respond(res, 200, "Business KYC verified successfully", business);
};

/**
 * Reject KYC for a business (admin-only).
 * businessId in req.params.businessId, optional reason in body.
 */
export const rejectBusiness = async (req: Request, res: Response) => {
  const businessId = req.params.businessId || req.body.businessId;
  const reason = req.body.reason;
  const business = await AdminBusinessService.rejectBusiness(
    businessId,
    reason,
  );
  respond(res, 200, "Business KYC rejected successfully", business);
};

export const approveManyBusinesses = async (req: Request, res: Response) => {
  const businessIds = req.body.businessIds;
  const result = await AdminBusinessService.approveManyBusinesses(businessIds);
  respond(res, 200, "Businesses KYC verified successfully", result);
};

export const rejectManyBusinesses = async (req: Request, res: Response) => {
  const businessIds = req.body.businessIds;
  // const reason = req.body.reason;
  const result = await AdminBusinessService.rejectManyBusinesses(
    businessIds,
    // reason,
  );
  respond(res, 200, "Businesses KYC rejected successfully", result);
};

/**
 * Get a single business by ID (admin-only).
 * businessId in req.params.id
 */
export const getBusinessById = async (req: Request, res: Response) => {
  const businessId = req.params.id;
  const business = await AdminBusinessService.getAdminBusinessById(businessId);
  if (!business) {
    return respond(res, 404, "Business not found");
  }
  respond(res, 200, "Business retrieved successfully", business);
};

export const getBusinessReferralData = async (req: Request, res: Response) => {
  const businessId = req.params.id;
  const options = {
    page: Number(req.query.page) || 1,
    limit: Number(req.query.limit) || 5,
  };
  const data = await AdminBusinessService.getBusinessReferrals(
    businessId,
    options,
  );
  respond(res, 200, "Business referral data retrieved successfully", data);
};

export const getBusinessRewardHistory = async (req: Request, res: Response) => {
  const businessId = req.params.id;
  const options = {
    page: Number(req.query.page) || 1,
    limit: Number(req.query.limit) || 5,
  };
  const data = await AdminBusinessService.getBusinessRewardHistory(
    businessId,
    options,
  );
  respond(res, 200, "Business reward history retrieved successfully", data);
};

export const getBusinessBadgeProgress = async (req: Request, res: Response) => {
  const businessId = req.params.id;
  const data = await AdminBusinessService.getBusinessBadgeProgress(businessId);
  respond(res, 200, "Business badge progress retrieved successfully", data);
};

export const updateBusiness = async (req: Request, res: Response) => {
  const { businessId } = req.params;
  const data = req.body;

  const updatedBusiness = await AdminBusinessService.updateBusiness(
    data,
    businessId,
  );

  respond(res, 200, "Business data updated successfully", updatedBusiness);
};

export const updateBusinessCommission = async (req: Request, res: Response) => {
  const { businessId } = req.params;
  const data = req.body;

  const updatedBusiness = await AdminBusinessService.updateBusinessCommission(
    data,
    businessId,
  );

  respond(
    res,
    200,
    "Business commission updated successfully",
    updatedBusiness,
  );
};
