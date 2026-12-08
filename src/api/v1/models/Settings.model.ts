import { Document, ObjectId, Schema, model } from "mongoose";
import { DEFAULT_SETTINGS } from "../services/settings/settings.defaults";

export type FeeType = "percentage" | "flat";
export type VehicleType = "motorcycle" | "bicycle" | "walker";

export interface PayoutSchedule {
  days: string[];
  time: string;
  pendingPayoutTiming: number; // 1 day after transaction is created.
}

export const allowedPayoutDays = [
  "monday",
  "tuesday",
  "wednesday",
  "thursday",
  "friday",
  "saturday",
  "sunday",
];

export interface ISettings extends Document {
  _id: ObjectId;

  general: {
    name: string;
    email: string;
    timezone: string;
    currency: string;
    defaultOrderRadius: number;
    logoUrl?: string;
  };

  tax: {
    vatRate: number;
    whtRate: number;
  };

  customer: {
    serviceFee: {
      serviceFeeType: FeeType;
      value: number;
      cap: number;
    };

    minimumOrderValue: number;
    deliveryFees: {
      vehicleType: VehicleType;
      baseFee: number;
      perKmFee: number;
      maxDistanceKm?: number;
    }[];
  };

  vendor: {
    commission: {
      commissionType: FeeType;
      value: number;
    };

    serviceFee: {
      serviceFeeType: FeeType;
      value: number;
      cap: number;
    };

    onboardingFee: {
      value: number; // fixed = 1500
    };

    payoutSchedule: PayoutSchedule;
  };

  riders: {
    vehicleType: VehicleType;

    commission: {
      commissionType: FeeType;
      value: number; // platform cut
    };

    perKmFee: number;
    surgeMultiplier: number;

    cancellationPenalty: number; // ₦100

    deductions: {
      hmo: number;
      penaltiesEnabled: boolean;
    };

    payoutSchedule: PayoutSchedule;
  }[];

  // general settings for riders
  rider: {
    payoutSchedule: PayoutSchedule;
  };

  platform: {
    paymentGateway: {
      percentage: number;
      additionalFlatFee: number;
      cap: number;
    };

    surgeEnabled: boolean;
  };

  promotionConfig: {
    [currency: string]: IPromotionConfig;
  };

  levelConfig?: {
    starter: number;
    influencer: number;
    ambassador: number;
    champion: number;
    legend: number;
  };

  meta?: {
    updatedBy?: ObjectId;
    updatedAt?: Date;
  };

  createdAt: Date;
  updatedAt: Date;
}

export type PromotionRewardType = "CREDIT_WALLET" | "ORDER_DISCOUNT" | null;
export type PromotionRewardEvent =
  | "ORDER.COMPLETED"
  | "DELIVERY.COMPLETED"
  | "SIGNUP"
  | "RATING.GIVEN"
  | null;

export enum IPointCategory {
  ORDER_COMPLETED = "ORDER_COMPLETED",
  ORDER_FULFILLMENT = "ORDER_FULFILLMENT",
  DELIVERY_COMPLETED = "DELIVERY_COMPLETED",
  RATING = "RATING",
  BONUS = "BONUS",
  REFERRAL = "REFERRAL",
  MILESTONE = "MILESTONE",
  LOGIN = "LOGIN",
}

export interface IPointConfig {
  title: string;
  value: number;
  subtitle: string;
  category: IPointCategory;
  events: string[];
  structure?: string;
  minOccurrence?: number;
  minValue?: number;
}

export interface IPromotionReward {
  amount: number;
  type: PromotionRewardType;
  event: PromotionRewardEvent;
  enabled: boolean;
}

export interface IPassivePromotionReward {
  amount: number;
  type: PromotionRewardType;
  event: PromotionRewardEvent;
  enabled: boolean;
  duration: number;
  threshold: number;
}

export interface IPromotionRoleConfig {
  reward: IPromotionReward;
  passiveReward?: IPassivePromotionReward;
}

export interface IPromotionEntityConfig {
  referrer: IPromotionRoleConfig;
  referee: IPromotionRoleConfig;
  points?: IPointConfig[];
}

export interface ICustomerPromotionConfig extends IPromotionEntityConfig {
  vendors: IPromotionEntityConfig;
}

export interface IVendorPromotionConfig extends IPromotionEntityConfig {
  customers: IPromotionEntityConfig;
  points?: IPointConfig[];
}

export interface IPromotionConfig {
  customers: ICustomerPromotionConfig;
  riders: IPromotionEntityConfig;
  vendors: IVendorPromotionConfig;

  pointRate: number;
  minThresholdValueToRedeemPoint: number;
}

const SettingsSchema = new Schema<ISettings>(
  {
    tax: {
      vatRate: { type: Number },
      whtRate: { type: Number },
    },

    general: {
      name: { type: String },
      email: { type: String },
      timezone: { type: String },
      currency: { type: String },
      defaultOrderRadius: { type: Number },
      logoUrl: { type: String },
    },

    customer: {
      serviceFee: {
        serviceFeeType: { type: String, enum: ["percentage", "flat"] },
        value: { type: Number },
        cap: { type: Number },
      },

      minimumOrderValue: { type: Number },
      deliveryFees: [
        {
          vehicleType: {
            type: String,
            enum: ["motorcycle", "bicycle", "walker"],
          },
          baseFee: { type: Number },
          perKmFee: { type: Number },
          maxDistanceKm: { type: Number, required: false },
        },
      ],
    },

    vendor: {
      commission: {
        commissionType: { type: String, enum: ["percentage", "flat"] },
        value: { type: Number },
      },
      serviceFee: {
        serviceFeeType: { type: String, enum: ["percentage", "flat"] },
        value: { type: Number },
        cap: { type: Number },
      },

      onboardingFee: {
        value: { type: Number },
      },

      payoutSchedule: {
        days: [{ type: String, enum: allowedPayoutDays }],
        time: { type: String },
        pendingPayoutTiming: { type: Number, default: 1 },
      },
    },

    riders: [
      {
        vehicleType: {
          type: String,
          enum: ["motorcycle", "bicycle", "walker"],
        },
        commission: {
          commissionType: { type: String, enum: ["percentage", "flat"] },
          value: { type: Number },
        },
        perKmFee: { type: Number },
        surgeMultiplier: { type: Number },
        cancellationPenalty: { type: Number },
        deductions: {
          hmo: { type: Number },
          penaltiesEnabled: { type: Boolean },
        },
        payoutSchedule: {
          days: [{ type: String, enum: allowedPayoutDays }],
          time: { type: String },
          pendingPayoutTiming: { type: Number, default: 1 },
        },
      },
    ],

    rider: {
      payoutSchedule: {
        days: [{ type: String }],
        time: { type: String },
        pendingPayoutTiming: { type: Number, default: 1 },
      },
    },

    platform: {
      paymentGateway: {
        percentage: { type: Number },
        additionalFlatFee: { type: Number },
        cap: { type: Number },
      },

      surgeEnabled: { type: Boolean },
    },

    meta: {
      updatedBy: { type: Schema.Types.ObjectId, ref: "Admin" },
      updatedAt: { type: Date },
    },

    promotionConfig: {
      type: Object,
      // default: DEFAULT_SETTINGS.promotionConfig,
    },

    levelConfig: {
      type: Object,
    },
  },
  { timestamps: true },
);

const Settings = model<ISettings>("Settings", SettingsSchema);
export default Settings;
