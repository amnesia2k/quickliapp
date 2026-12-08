import {
  ObjectId,
  Schema,
  model,
  Document,
  AggregatePaginateModel,
} from "mongoose";
import { ILocation } from "./User.model";
import mongoosePaginate from "mongoose-paginate-v2";
import aggregatePaginate from "mongoose-aggregate-paginate-v2";
import { PaginateModel } from "mongoose";
import { FeeType } from "./Settings.model";
import { ILevel } from "../types/shared";

export enum BusinessType {
  VENDOR = "vendor",
  BUSINESS = "business",
  SINGLE = "single",
  MULTIPLE = "multiple",
}

export enum BusinessCategory {
  RESTAURANT = "restaurant",
  GROCERY = "grocery",
  OTHER = "other",
}

export interface IBusiness extends Document {
  _id: ObjectId;
  id: string;
  ownerId: ObjectId; // References the Vendor _id

  name: string;
  email: string;
  phone: string;
  category: string;
  description?: string;
  businessType: "vendor" | "business" | "single" | "multiple";
  businessCategory: "restaurant" | "grocery" | "other";
  logoUrl?: string;
  wallet: {
    balance: number;
    currency: string;
  };

  points: number;
  businessRegistered: boolean;

  businessEntityType:
    | "private_limited_liability_company"
    | "business_name_enterprise"
    | "sole_proprietorship"
    | "partnership_llp"
    | "cooperative_society_association"
    | "public_limited_company"
    | "not_yet_registered";

  documents: {
    cacNumber: string;
    cacCertificateUrl: string;
    tin?: string;
    bvn?: string;
    nin?: string;
  };
  contract: {
    signed: boolean;
    contractLink: string;
    name: string;
    date: string;
    signedAt: Date;
  };

  identityVerification: {
    ninVerified: boolean;
    bvnVerified: boolean;
  };

  verification: {
    kycStatus: "unverified" | "pending" | "requested" | "verified" | "rejected";
    rejectionReason?: string;
    verificationStepsCompleted: string[]; // business-information -> kyc-upload -> bank-info-setup
    isFullyVerified: boolean;
    submittedAt: Date;
    approvedAt?: Date;
    lastUpdated: Date;
    documentUploaded: boolean;
  };

  bankInfo: {
    accountName: string;
    accountNumber: string;
    bankName: string;
    bankCode?: string;
    // bvn?: string;
    isVerified: boolean;
  };

  termsOfServiceAgreement: boolean;

  notificationPreferences?: {
    orderUpdates: { app: boolean; sms: boolean; email: boolean };
    reviewAlerts: { app: boolean; sms: boolean; email: boolean };
    payoutUpdates: { app: boolean; sms: boolean; email: boolean };
    promotionsAndAnnouncement: { app: boolean; sms: boolean; email: boolean };
  };

  country: string;
  location: ILocation;

  commission: {
    commissionType: FeeType;
    value: number;
  };

  hasProducts: boolean;
  onboardingFeePaid: boolean;

  level: ILevel;
  referralCode: string;
  referredByCode: string;
  referralApplied: boolean;
  referredAt: Date;

  createdAt: Date;
  updatedAt: Date;
}

export interface IBusinessModel
  extends PaginateModel<IBusiness>, AggregatePaginateModel<IBusiness> {}

const BusinessSchema = new Schema<IBusiness>(
  {
    id: { type: String },
    ownerId: { type: Schema.Types.ObjectId, ref: "Vendor" },

    name: { type: String, required: true },
    email: { type: String },
    phone: { type: String },

    category: { type: String },
    description: { type: String },

    wallet: {
      balance: { type: Number, default: 0 },
      currency: { type: String, default: "NGN" },
    },

    businessType: {
      type: String,
      enum: Object.values(BusinessType),
      default: "business",
    },
    businessCategory: {
      type: String,
      enum: Object.values(BusinessCategory),
      default: "restaurant",
    },

    logoUrl: String,

    termsOfServiceAgreement: { type: Boolean, default: true },
    points: {
      type: Number,
      default: 0,
    },
    businessRegistered: { type: Boolean, default: false },

    notificationPreferences: {
      orderUpdates: {
        app: { type: Boolean, default: true },
        sms: { type: Boolean, default: true },
        email: { type: Boolean, default: true },
      },
      reviewAlerts: {
        app: { type: Boolean, default: true },
        sms: { type: Boolean, default: true },
        email: { type: Boolean, default: true },
      },
      payoutUpdates: {
        app: { type: Boolean, default: true },
        sms: { type: Boolean, default: true },
        email: { type: Boolean, default: true },
      },
      promotionsAndAnnouncement: {
        app: { type: Boolean, default: true },
        sms: { type: Boolean, default: true },
        email: { type: Boolean, default: true },
      },
    },

    businessEntityType: {
      type: String,
      enum: [
        "non_profit",
        "private_limited_liability_company",
        "business_name_enterprise",
        "sole_proprietorship",
        "partnership_llp",
        "cooperative_society_association",
        "public_limited_company",
        "not_yet_registered",
      ],
    },

    documents: {
      cacNumber: { type: String },
      cacCertificateUrl: { type: String },
      tin: { type: String },
      bvn: { type: String },
      nin: { type: String },
    },

    contract: {
      signed: { type: Boolean, default: false },
      contractLink: { type: String },
      name: String,
      date: String,
      signedAt: Date,
    },

    identityVerification: {
      ninVerified: { type: Boolean, default: false },
      bvnVerified: { type: Boolean, default: false },
    },

    verification: {
      kycStatus: {
        type: String,
        enum: [
          "unverified",
          "pending",
          "requested",
          "verified",
          "rejected",
          "approved", // approved not needed..
        ],
        default: "unverified",
      },
      rejectionReason: { type: String },
      verificationStepsCompleted: [{ type: String }],
      isFullyVerified: { type: Boolean, default: false },
      submittedAt: { type: Date },
      approvedAt: { type: Date },
      lastUpdated: { type: Date },
      documentUploaded: { type: Boolean, default: false },
      // reuploadDocument: { }
    },

    bankInfo: {
      accountName: { type: String },
      accountNumber: { type: String },
      bankName: { type: String },
      bankCode: { type: String },
      // bvn: { type: String },
      isVerified: { type: Boolean },
    },

    country: {
      type: String,
    },
    location: {
      lat: {
        type: Number,
      },
      lng: {
        type: Number,
      },
      address: {
        type: String,
      },
      city: {
        type: String,
      },
      state: {
        type: String,
      },
      country: {
        type: String,
      },
      placeId: {
        type: String,
      },
    },

    commission: {
      commissionType: { type: String, enum: ["percentage", "flat"] },
      value: { type: Number },
    },
    hasProducts: { type: Boolean, default: false },
    onboardingFeePaid: { type: Boolean, default: false },

    level: {
      type: String,
      default: "starter",
      enum: ["starter", "influencer", "ambassador", "champion", "legend"],
    },

    referralCode: {
      type: String,
      // unique: true,
      // sparse: true,
      // default: () => generateReferralCode(),
    },
    referredByCode: {
      type: String,
    },
    referralApplied: {
      type: Boolean,
      default: false,
    },
    referredAt: Date,
  },
  {
    timestamps: true,
    toJSON: { virtuals: true },
    toObject: { virtuals: true },
  },
);

BusinessSchema.virtual("owner", {
  ref: "Vendor",
  localField: "ownerId",
  foreignField: "_id",
  justOne: true,
  options: {
    select: "_id fullname email phone profilePicture role deactivated",
  },
});

BusinessSchema.methods.toJSON = function () {
  const user = this.toObject();
  delete user.documents?.bvn;
  delete user.documents?.nin;

  return user;
};

// hash bvn & nin

BusinessSchema.plugin(aggregatePaginate);
BusinessSchema.plugin(mongoosePaginate);

const Business = model<IBusiness, IBusinessModel>("Business", BusinessSchema);
export default Business;
