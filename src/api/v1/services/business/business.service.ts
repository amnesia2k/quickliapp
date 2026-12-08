import mongoose, { ObjectId, Types } from "mongoose";
import Business, { IBusiness } from "../../models/Business.model";
import { ILocation } from "../../models/User.model";
import {
  CustomError,
  resolvePublicTemplateDir,
  sanitizeForm,
  generatePdfFromHtml,
  getTimestamp,
  flatten,
  generateReferralCode,
} from "../../utils";
import StaffService from "../staff/staff.service";
import Outlet from "../../models/Outlet.model";
import outletsService from "../outlets/outlets.service";
import VendorService from "../vendors/vendors.service";
import bankAccountService from "../bankaccount/bankaccount.service";
import { readFile } from "fs/promises";
import hbs from "handlebars";
import moment from "moment";
import ENV from "../../constants/env.constant";
import { Parser } from "json2csv";
import Vendor from "../../models/Vendor.model";
import PermissionService from "../permission/permission.service";
import { buildSearchFilter } from "../../utils/search/search.filter.util";
import { defaultOpeningHours } from "../../constants/bussiness.constant";
import BusinessPromotionsService from "../promotions/userpromotions/business";
import cacheManager from "../cache/cache.manager";
import activityEvents, {
  ActivityEvents,
} from "../../events/activities/activities.events";
import logger from "../../utils/logger/logger.util";

interface OnboardingPhase1Params {
  name: string;
  businessCategory: "restaurant" | "grocery" | "other";
  businessType: "single" | "multiple" | "vendor" | "business";
  location: ILocation;
  logoUrl?: string;
  businessRegistered?: boolean;
  businessEntityType?: any;
}

export class BusinessService {
  async setupBusinessInfo(vendorId: string, data: OnboardingPhase1Params) {
    const {
      name,
      businessCategory,
      businessType,
      location,
      logoUrl,
      businessRegistered,
      businessEntityType,
    } = data;

    if (!vendorId) {
      throw new CustomError("Vendor ID is required", 400);
    }

    const vendor = await VendorService.getById(vendorId);

    // Check if business already exists for this vendor
    let business = await Business.findOne({ ownerId: vendorId });

    if (!business) {
      // Create new business
      business = new Business({
        ownerId: vendorId,
        name,
        businessCategory,
        businessType,
        location,
        country: location.country,
        category: businessCategory,
        logoUrl,
        email: vendor?.email,
        phone: vendor?.phone,
        businessRegistered,
        businessEntityType,
        description: "",
        referralCode: generateReferralCode(),
      });

      if (vendor && vendor.referredByCode) {
        try {
          await BusinessPromotionsService.setupReferral(
            business as any,
            vendor.referredByCode,
          );

          // Clear from vendor
          await Vendor.findByIdAndUpdate(vendorId, {
            $unset: { referredByCode: 1, referredAt: 1 },
          });
        } catch (e) {
          logger.error(
            "[BusinessService.setupBusinessInfo]: Error setting up referral",
            e,
          );
        }
      }

      if (logoUrl) {
        business.logoUrl = logoUrl;
      }
      await business.save();

      await outletsService.createOutlet(business._id, {
        name: `${name} HQ`,
        email: vendor?.email,
        phone: vendor?.phone,
        location,
        isHq: true,
        openingHours: defaultOpeningHours,
      });

      if (vendor && vendor.referredByCode) {
        activityEvents.emit(ActivityEvents.BUSINESS_SETUP, business._id);
      }

      // create default roles/permissions here
      await PermissionService.upsertDefaultBusinessRoles(
        business._id.toString(),
      );
    } else {
      // Update existing business
      business.name = name;
      business.businessCategory = businessCategory;
      business.businessType = businessType;
      business.category = businessCategory;
      business.location = location;
      business.country = location.country;

      if (typeof businessRegistered !== "undefined") {
        business.businessRegistered = businessRegistered;
      }
      if (data?.businessEntityType) {
        business.businessEntityType = businessEntityType;
      }

      if (logoUrl) {
        business.logoUrl = logoUrl;
      }

      await business.save();
    }

    const { business: businessInfo } = await this.updateVerificationStep(
      business!._id,
      "business-information",
    );

    return {
      message: "Business information saved successfully.",
      business: businessInfo,
    };
  }

  /**
   * Sets up KYC details for a business.
   * @param businessId - The ID of the business to update.
   * @param kycData - The KYC details to set.
   *   {
   *     tin?: string,
   *     cacCertificateUrl: string, // URL to uploaded CAC document (image/pdf)
   *   }
   */
  async setupKycDetails(
    businessId: string,
    kycData: {
      cacNumber: string;
      nin: string;
      bvn: string;
      tin?: string;
      cacCertificateUrl: string;
      businessEntityType: string;
    },
  ) {
    const business = await Business.findById(businessId);
    if (!business) {
      throw new CustomError("Business not found", 404);
    }

    // Update KYC details
    if (kycData.businessEntityType)
      business.businessEntityType = kycData.businessEntityType as any;
    business.documents.cacNumber = kycData.cacNumber;

    if (kycData?.cacCertificateUrl)
      business.documents.cacCertificateUrl = kycData?.cacCertificateUrl;
    if (kycData.tin) {
      business.documents.tin = kycData.tin;
    }

    if (kycData.bvn) {
      business.documents.bvn = kycData.bvn;
      // business.identityVerification.bvnVerified = true;
    }
    if (kycData.nin) {
      business.documents.nin = kycData.nin;
      // business.identityVerification.ninVerified = true;
    }

    await business.save();

    const { business: businessInfo } = await this.updateVerificationStep(
      businessId,
      "kyc-upload",
      "requested",
    );

    return {
      message: "KYC details uploaded successfully.",
      business: businessInfo,
    };
  }

  /**
   * Updates the verification status and steps for a business after a given step.
   * @param businessId - The ID of the business to update.
   * @param step - The verification step to add (e.g., "kyc-upload", "business-information", "bank-info-setup").
   * @param kycStatus - (Optional) The new KYC status to set (e.g., "requested", "verified", etc.).
   * @returns The updated business object.
   */
  async updateVerificationStep(
    businessId: string | ObjectId,
    step: string,
    kycStatus?: "pending" | "requested" | "verified" | "rejected",
  ) {
    // Build the update object
    const update: any = {};
    if (step) {
      // Fetch the current business to check for existing steps
      const business = await Business.findById(businessId, {
        "verification.verificationStepsCompleted": 1,
      });
      if (
        business &&
        !business.verification.verificationStepsCompleted.includes(step)
      ) {
        update["$push"] = {
          "verification.verificationStepsCompleted": step,
        };
      }
    }
    if (kycStatus) {
      update["verification.kycStatus"] = kycStatus;
    }
    update["verification.lastUpdated"] = new Date();

    // Use findByIdAndUpdate with new: true to return the updated document
    const business = await Business.findByIdAndUpdate(businessId, update, {
      new: true,
    });

    if (!business) {
      throw new CustomError("Business not found", 404);
    }

    return {
      message: "Verification step updated successfully.",
      business,
    };
  }

  /**
   * Sets up or updates the bank details for a business.
   * @param businessId - The ID of the business to update.
   * @param bankInfo - The bank information to set (accountName, accountNumber, bankName, bankCode?).
   * @returns The updated business object.
   */
  async setupBankDetails(
    businessId: ObjectId,
    bankInfo: {
      accountName: string;
      accountNumber: string;
      bankName: string;
      bankCode?: string;
    },
  ) {
    // Find the business
    const business = await Business.findById(businessId);
    if (!business) {
      throw new CustomError("Business not found", 404);
    }

    const outlet = await Outlet.findOne({ businessId: businessId });
    if (!outlet) {
      throw new CustomError("Outlet not found", 404);
    }

    // Set ownerId and ownerType for outlet
    const bankAccountData = {
      ...bankInfo,
      ownerId: outlet._id,
      ownerType: "Outlet",
      businessId: businessId,
      accountType: "nuban",
      currency: "NGN",
      country: "NG",
    };

    const account = await bankAccountService.upsertBankAccount(bankAccountData);
    // // Update bank info
    // business.bankInfo.accountName = bankInfo.accountName;
    // business.bankInfo.accountNumber = bankInfo.accountNumber;
    // business.bankInfo.bankName = bankInfo.bankName;
    // if (bankInfo.bankCode) {
    //   business.bankInfo.bankCode = bankInfo.bankCode;
    // }

    // // Optionally, you may want to set isVerified to false until verification is done
    // business.bankInfo.isVerified = false;

    // Save the business
    // await business.save();

    // Update verification step
    const { business: businessInfo } = await this.updateVerificationStep(
      businessId,
      "bank-info-setup",
    );

    const bankInfoOnly = {
      accountName: account.accountName,
      accountNumber: account.accountNumber,
      bankName: account.bankName,
      bankCode: account.bankCode,
      isVerified: account.isVerified,
      currency: account.currency,
      country: account.country,
      accountType: account.accountType,
    };
    const _business = businessInfo.toObject();
    _business.bankInfo = bankInfoOnly;

    return {
      message: "Bank details set up successfully.",
      business: _business,
    };
  }

  /**
   * Updates general business details except for document KYC details and bank details.
   * Uses findByIdAndUpdate for atomic updates. Location updates will not overwrite the whole object if only a subfield is provided.
   * @param businessId - The ID of the business to update.
   * @param updateData - The fields to update (excluding documents and bankInfo).
   * @returns The updated business object.
   */
  async updateBusinessDetails(
    businessId: string | ObjectId,
    updateData: Partial<{
      name: string;
      businessCategory: "restaurant" | "grocery" | "other";
      businessType: "single" | "multiple" | "vendor" | "business";
      location: ILocation;
      logoUrl?: string;
      category?: string;
      description?: string;
      country?: string;
      // Add other updatable fields as needed, but exclude 'documents' and 'bankInfo'
    }>,
  ) {
    // Only allow specific fields to be updated
    const updatableFields = [
      "name",
      "businessCategory",
      "businessType",
      "location",
      "logoUrl",
      "category",
      "description",
      "businessRegistered",
      "businessEntityType",
    ];

    // Build the update object with only allowed fields
    const updateObj: any = {};
    for (const field of updatableFields) {
      if (field in updateData) {
        updateObj[field] = (updateData as any)[field];
      }
    }

    const business = await Business.findByIdAndUpdate(
      businessId,
      { $set: updateObj },
      { new: true },
    );

    if (!business) {
      throw new CustomError("Business not found", 404);
    }

    return {
      message: "Business details updated successfully.",
      business,
    };
  }

  /**
   * Updates notification preferences for a business.
   * @param businessId - The ID of the business to update.
   * @param preferences - The notification preferences to update.
   * @returns The updated business object.
   */
  async updateNotificationPreferences(
    businessId: string | ObjectId,
    preferences: Record<string, any>,
  ) {
    const business = await Business.findById(businessId);

    if (!business) {
      throw new CustomError("Business not found", 404);
    }

    const currentPreferences = business.notificationPreferences;

    const keys = [
      "orderUpdates",
      "reviewAlerts",
      "payoutUpdates",
      "promotionsAndAnnouncement",
    ];
    const updatedPreferences = Object.fromEntries(
      keys.map((key) => [
        key,
        { ...(currentPreferences?.[key] || {}), ...(preferences?.[key] || {}) },
      ]),
    );

    const updatedBusiness = await Business.findByIdAndUpdate(
      businessId,
      { $set: { notificationPreferences: updatedPreferences } },
      { new: true },
    );

    return updatedBusiness;
  }

  async getBusinessesByVendorId(
    vendorId: string,
    query: { search?: string; page?: number; limit?: number } = {},
  ) {
    const filterStages: any[] = [];

    filterStages.push({
      $match: {
        ownerId: new Types.ObjectId(String(vendorId)),
      },
    });

    const searchFilter = buildSearchFilter(query, ["name", "email", "phone"]);

    if (searchFilter) {
      filterStages.push({ $match: searchFilter });
    }

    const page = query.page ? Number(query.page) : 1;
    const limit = query.limit ? Number(query.limit) : 10;

    // Aggregate pipeline
    const pipeline = Business.aggregate(filterStages);

    // Paginate
    const paginated = await Business.aggregatePaginate(pipeline, {
      page,
      limit,
      sort: { createdAt: -1 },
    });

    return paginated;
  }

  async getBusinessesById(businessId: string) {
    const businesses = await Business.find({ _id: businessId });
    return businesses;
  }

  async getBusinessById(businessId: string) {
    const business = await Business.findOne({ _id: businessId });
    if (business && !business.referralCode) {
      business.referralCode = generateReferralCode();
      await business.save();
    }
    return business;
  }

  async getVendorBusiness(vendorId: string) {
    const business = await Business.findOne({ ownerId: vendorId });
    if (business && !business.referralCode) {
      business.referralCode = generateReferralCode();
      await business.save();
    }
    return business;
  }

  async getHQorMainOutlet(businessId: string) {
    const outlet = await Outlet.findOne({
      isHq: true,
      businessId,
    });

    if (!outlet) {
      return await Outlet.findOne({ businessId });
    }

    return outlet;
  }

  static vendorContractTemplate: string | null = null;
  // this is meant to load vendor template to memory.
  static async getVendorContractTemplate() {
    if (!this.vendorContractTemplate) {
      this.vendorContractTemplate = await readFile(
        resolvePublicTemplateDir("vendor_contract.hbs"),
        "utf-8",
      );
    }
    return this.vendorContractTemplate;
  }

  async generateContract(
    businessId: string,
    userId: string,
    data: {
      name: string;
      date: string;
    },
  ) {
    const contractKey = `business:contract:${businessId}`;

    const { name, date } = data;
    const business = await Business.findOne({
      _id: businessId,
      ownerId: userId,
    });
    if (!business) throw new CustomError("Business not found", 404);

    const source = await BusinessService.getVendorContractTemplate();
    const template = hbs.compile(source);

    const momentDate = moment(date);
    const day = momentDate.date();
    const month = momentDate.format("MMMM");
    const year = momentDate.format("YYYY");

    const quickliAddress =
      "3rd Floor, South Gate, 54B Adeniyi Jones, Oba Akran, Ikeja 101233, Lagos";
    const address = business?.location?.address;

    const contractHtml = template({
      name,
      day,
      month,
      year,
      quickliAddress,
      address,
      businessName: business!.name,
    });

    cacheManager.set(
      contractKey,
      JSON.stringify({ name, date, contract: contractHtml }),
      "EX",
      60 * 60,
    );

    await business?.updateOne({
      // $set: {
      "contract.name": name,
      "contract.date": date,
      // },
    });

    return { contract: contractHtml };
  }

  async downloadContract(businessId: string, userId: string) {
    const contractKey = `business:contract:${businessId}`;

    const cachedContract = await cacheManager.get(contractKey);
    if (cachedContract) {
      const { name, date, contract } = JSON.parse(cachedContract);
      const pdfBuffer = await generatePdfFromHtml(contract);
      return {
        contract: pdfBuffer,
        fileName: `${name}_contract_${date}.pdf`,
      };
    }

    const business = await Business.findOne({
      _id: businessId,
      ownerId: userId,
    });
    if (!business) throw new CustomError("Business not found", 404);
    const { name, date } = business.contract;

    const source = await BusinessService.getVendorContractTemplate();
    const template = hbs.compile(source);

    const momentDate = moment(date);
    const day = momentDate.date();
    const month = momentDate.format("MMMM");
    const quickliAddress = "4B Onifade Close Ajah Lagos Nigeria";
    const address = business?.location?.address;

    const contractHtml = template({
      name,
      day,
      month,
      quickliAddress,
      address,
      businessName: business!.name,
    });

    const pdfBuffer = await generatePdfFromHtml(contractHtml);

    cacheManager.set(
      contractKey,
      JSON.stringify({ name, date, contract: contractHtml }),
      "EX",
      60 * 60,
    );

    return {
      contract: pdfBuffer,
      fileName: `${business!.name}_contract_${date}.pdf`,
    };
  }

  async signContract(
    businessId: string,
    userId: string,
    data: {
      contractLink: string;
    },
  ) {
    const _business = await Business.findOne({
      _id: businessId,
      ownerId: userId,
    });
    if (!_business) throw new CustomError("Business not found", 404);

    const { contractLink } = data;
    const update = flatten({
      contract: {
        signed: true,
        contractLink,
        signedAt: getTimestamp(),
      },
    });

    const business = await Business.findByIdAndUpdate(
      businessId,
      {
        $set: update,
      },
      {
        new: true,
      },
    );

    return business;
  }

  /**
   * Fetch all businesses and return CSV string, including verification status.
   */

  /**
   * Export all vendors and their mapped businesses as a CSV (uses aggregation).
   * If a vendor does not have a business, return "Business not onboarded yet..." for business columns.
   * Each row represents a vendor (with their business, if any).
   */
  async exportAllBusinessesAsCSV() {
    // Dynamically require Vendor and Business to prevent circular deps
    // BusinessType, keys etc may be useful if needed
    // Get all vendors with their associated businesses using $lookup
    // The lookup will result in 'businesses' array for each vendor (expecting max 1)
    const pipeline = [
      {
        $lookup: {
          from: "businesses", // collection name is always lowercase plural
          localField: "_id",
          foreignField: "ownerId",
          as: "businesses",
        },
      },
      // We expect one business or none. Unwind for easier access, preserve empty
      {
        $unwind: {
          path: "$businesses",
          preserveNullAndEmptyArrays: true,
        },
      },
    ];
    // Find all vendors and populate their business (if any)
    const results = await Vendor.aggregate(pipeline);

    if (!results || results.length === 0) {
      return {
        csv: "",
        filename: "vendors_businesses.csv",
      };
    }

    // Set up CSV fields:
    const vendorFields = [
      { label: "Vendor Id", value: "_id" },
      { label: "Vendor Name", value: "fullname" },
      { label: "Vendor Email", value: "email" },
      { label: "Vendor Phone", value: "phone" },
      { label: "Vendor Role", value: "role" },
      {
        label: "Vendor Created At",
        value: (row) => (row.createdAt ? row.createdAt.toISOString() : ""),
      },
      {
        label: "Vendor Updated At",
        value: (row) => (row.updatedAt ? row.updatedAt.toISOString() : ""),
      },
    ];

    const businessFields = [
      {
        label: "Business Name",
        value: (row) =>
          row.businesses
            ? (row.businesses.name ?? "")
            : "Business not onboarded yet...",
      },
      {
        label: "Business Email",
        value: (row) =>
          row.businesses
            ? (row.businesses.email ?? "")
            : "Business not onboarded yet...",
      },
      {
        label: "Business Phone",
        value: (row) =>
          row.businesses
            ? (row.businesses.phone ?? "")
            : "Business not onboarded yet...",
      },
      {
        label: "Business Category",
        value: (row) =>
          row.businesses
            ? (row.businesses.category ?? "")
            : "Business not onboarded yet...",
      },
      {
        label: "Business Type",
        value: (row) =>
          row.businesses
            ? (row.businesses.businessType ?? "")
            : "Business not onboarded yet...",
      },
      {
        label: "Business Category (Type)",
        value: (row) =>
          row.businesses
            ? (row.businesses.businessCategory ?? "")
            : "Business not onboarded yet...",
      },
      {
        label: "Business Country",
        value: (row) =>
          row.businesses
            ? (row.businesses.country ?? "")
            : "Business not onboarded yet...",
      },
      {
        label: "Business Address",
        value: (row) =>
          row.businesses?.location?.address ??
          (row.businesses ? "" : "Business not onboarded yet..."),
      },
      {
        label: "Business State",
        value: (row) =>
          row.businesses?.location?.state ??
          (row.businesses ? "" : "Business not onboarded yet..."),
      },
      {
        label: "Business City",
        value: (row) =>
          row.businesses?.location?.city ??
          (row.businesses ? "" : "Business not onboarded yet..."),
      },
      {
        label: "Business Wallet Balance",
        value: (row) =>
          row.businesses?.wallet?.balance ??
          (row.businesses ? "" : "Business not onboarded yet..."),
      },
      {
        label: "Business Wallet Currency",
        value: (row) =>
          row.businesses?.wallet?.currency ??
          (row.businesses ? "" : "Business not onboarded yet..."),
      },
      {
        label: "Business Registered",
        value: (row) =>
          typeof row.businesses?.businessRegistered !== "undefined"
            ? row.businesses.businessRegistered
            : row.businesses
              ? ""
              : "Business not onboarded yet...",
      },
      {
        label: "Business Terms of Service Agreement",
        value: (row) =>
          typeof row.businesses?.termsOfServiceAgreement !== "undefined"
            ? row.businesses.termsOfServiceAgreement
            : row.businesses
              ? ""
              : "Business not onboarded yet...",
      },
      {
        label: "Business KYC Status",
        value: (row) =>
          row.businesses?.verification?.kycStatus ??
          (row.businesses ? "" : "Business not onboarded yet..."),
      },
      {
        label: "Business Fully Verified?",
        value: (row) =>
          typeof row.businesses?.verification?.isFullyVerified !== "undefined"
            ? row.businesses.verification.isFullyVerified
            : row.businesses
              ? ""
              : "Business not onboarded yet...",
      },
      {
        label: "Business Created At",
        value: (row) =>
          row.businesses?.createdAt
            ? new Date(row.businesses.createdAt).toISOString()
            : row.businesses
              ? ""
              : "Business not onboarded yet...",
      },
      {
        label: "Business Updated At",
        value: (row) =>
          row.businesses?.updatedAt
            ? new Date(row.businesses.updatedAt).toISOString()
            : row.businesses
              ? ""
              : "Business not onboarded yet...",
      },
    ];

    // Build map for all rows
    // .aggregate() gives us array already
    const mapped = results.map((row) => {
      // For json2csv, flatten to objects with string keys
      const out: Record<string, any> = {};

      for (const field of vendorFields) {
        let val =
          typeof field.value === "function"
            ? field.value(row)
            : row[field.value];
        if (val === null || typeof val === "undefined") val = "";
        out[field.label] = val;
      }
      for (const field of businessFields) {
        let val =
          typeof field.value === "function"
            ? field.value(row)
            : row[field.value];
        if (val === null || typeof val === "undefined") val = "";
        out[field.label] = val;
      }
      return out;
    });

    let csv;
    try {
      // Only import json2csv here due to architectural constraints
      // Construct CSV with column order as per the labels
      const fields = [
        ...vendorFields.map((f) => f.label),
        ...businessFields.map((f) => f.label),
      ];

      const parser = new Parser({ fields });
      csv = parser.parse(mapped);
    } catch (err) {
      throw new CustomError(
        "Failed to export vendors and businesses as CSV",
        500,
      );
    }

    return {
      csv,
      filename: `vendors_businesses_${ENV.NODE_ENV}${moment().format("YYYYMMDD_HHmmss")}.csv`,
    };
  }
}

export default new BusinessService();
