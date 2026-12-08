import { Request, Response } from "express";
import BusinessService from "../../services/business/business.service";
import respond from "../../utils/respond";

/**
 * Sets up or updates the business information (phase 1 onboarding).
 */
export const setupBusinessInfo = async (req: Request, res: Response) => {
  const vendorId = req.user._id;
  const { message, business } = await BusinessService.setupBusinessInfo(
    vendorId,
    req.body,
  );
  respond(res, 200, message, business);
};

/**
 * Sets up KYC details for a business.
 */
export const setupKycDetails = async (req: Request, res: Response) => {
  const businessId = req.body.businessId;
  const { message, business } = await BusinessService.setupKycDetails(
    businessId,
    req.body,
  );
  respond(res, 200, message, business);
};

/**
 * Updates the verification step for a business.
 */
export const updateVerificationStep = async (req: Request, res: Response) => {
  const businessId = req.body.businessId;
  const { step } = req.body;
  const { message, business } = await BusinessService.updateVerificationStep(
    businessId,
    step,
  );
  respond(res, 200, message, business);
};

/**
 * Sets up or updates the bank details for a business.
 */
export const setupBankDetails = async (req: Request, res: Response) => {
  const businessId = req.params.businessId || req.body.businessId;
  const { message, business } = await BusinessService.setupBankDetails(
    businessId,
    req.body,
  );
  respond(res, 200, message, business);
};

/**
 * Updates general business details (excluding KYC and bank info).
 */
export const updateBusinessDetails = async (req: Request, res: Response) => {
  const businessId = req.params.businessId || req.body.businessId;
  const { message, business } = await BusinessService.updateBusinessDetails(
    businessId,
    req.body,
  );
  respond(res, 200, message, business);
};

/**
 * Generates a contract for a business.
 * Expects: businessId, name, and date in the request body.
 * Returns: contract HTML.
 */
export const generateContract = async (req: Request, res: Response) => {
  const { businessId, name, date } = req.body;
  const userId = req.user._id;

  const result = await BusinessService.generateContract(businessId, userId, {
    name,
    date,
  });
  respond(res, 200, "Contract generated successfully.", result);
};

export const downloadContract = async (req: Request, res: Response) => {
  const { businessId } = req.body;
  const userId = req.user._id;

  const { contract, fileName } = await BusinessService.downloadContract(
    businessId,
    userId,
  );

  res.setHeader("Content-Type", "application/pdf");
  res.setHeader("Content-Disposition", `attachment; filename="${fileName}"`);
  res.status(200).send(contract);
};

/**
 * Signs a contract for a business.
 * Expects: businessId in body or params, and a file uploaded (multer middleware).
 * The file's filename is used as the contractLink.
 */
export const signContract = async (req: Request, res: Response) => {
  const file: any = req.file;
  const userId = req.user._id;

  if (!file || !file.location) {
    return respond(res, 400, "Contract file is required.");
  }
  const businessId = req.body.businessId || req.params.businessId;
  const contractLink = file.location;
  const business = await BusinessService.signContract(businessId, userId, {
    contractLink,
  });
  respond(res, 200, "Contract signed successfully.", business);
};

/**
 * Gets all businesses for the current vendor.
 */
export const getBusinessesByVendorId = async (req: Request, res: Response) => {
  const vendorId = req.user._id;

  // const { search, page, limit } = req.query;

  const businesses = await BusinessService.getBusinessesByVendorId(vendorId, {
    // search: typeof search === "string" ? search : undefined,
    // page: page ? Number(page) : 1,
    // limit: limit ? Number(limit) : 20,
    ...req.query,
  });

  respond(res, 200, "Businesses retrieved successfully.", businesses);
};

export const getBusinessById = async (req: Request, res: Response) => {
  const businessId = req.params.id;
  const business = await BusinessService.getBusinessesById(businessId);
  respond(res, 200, "Business retrieved successfully.", business);
};

export const getVendorBusiness = async (req: Request, res: Response) => {
  const business = await BusinessService.getVendorBusiness(req.user._id);
  respond(res, 200, "Business retrieved successfully.", business);
};

/**
 * Updates notification preferences for a business.
 */
export const updateNotificationPreferences = async (
  req: Request,
  res: Response,
) => {
  const businessId = req.params.businessId;
  const business = await BusinessService.updateNotificationPreferences(
    businessId,
    req.body.notificationPreferences,
  );
  respond(res, 200, "Notification preferences updated successfully.", business);
};

/**
 * Middleware to check if the business belongs to the logged-in user (vendor).
 * If not, returns a 401 Unauthorized response.
 */
export const verifyBusinessOwnership = async (
  req: Request,
  res: Response,
  next: () => void,
) => {
  try {
    const businessId =
      req.params.businessId || req.body.businessId || req.params.id;
    if (!businessId) {
      return respond(res, 400, "Business ID is required.");
    }

    // Validate businessId first
    if (!businessId || typeof businessId !== "string") {
      return respond(res, 400, "Invalid business ID.");
    }
    const business = await BusinessService.getBusinessById(businessId);

    if (!business) {
      return respond(res, 404, "Business not found.");
    }

    // Check if the business belongs to the logged-in user using ownerId
    if (String(business!.ownerId) !== String(req.user._id)) {
      return respond(res, 401, "Unauthorized: You do not own this business.");
    }

    req.business = business;
    next();
  } catch (error) {
    console.log(error);
    return respond(res, 500, "Internal server error.");
  }
};

export const allBusinessExport = async (req, res) => {
  const { csv, filename } = await BusinessService.exportAllBusinessesAsCSV();
  res.setHeader("Content-Type", "text/csv");
  res.setHeader("Content-Disposition", `attachment; filename="${filename}"`);
  res.status(200).send(csv);
};
