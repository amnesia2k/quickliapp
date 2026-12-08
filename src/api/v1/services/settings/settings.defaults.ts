import { ISettings, IPointCategory } from "../../models/Settings.model";

// This file ONLY holds the default settings.

export const DEFAULT_SETTINGS: Partial<ISettings> = {
  general: {
    name: "QUICKLI HQ",
    email: "support@quickliapp.com",
    timezone: "(GMT +1) West Africa",
    currency: "NGN",
    defaultOrderRadius: 6,
    logoUrl: "", // TODO: collect logo url later for this field
  },

  tax: {
    vatRate: 7.5,
    whtRate: 5,
  },

  customer: {
    serviceFee: {
      serviceFeeType: "percentage",
      value: 5,
      cap: 1000,
    },

    minimumOrderValue: 3000,

    deliveryFees: [
      {
        vehicleType: "motorcycle",
        baseFee: 500,
        perKmFee: 120,
      },
      {
        vehicleType: "bicycle",
        baseFee: 400,
        perKmFee: 80,
      },
      {
        vehicleType: "walker",
        baseFee: 300,
        perKmFee: 50,
        maxDistanceKm: 3,
      },
    ],
  },

  vendor: {
    commission: {
      commissionType: "percentage",
      value: 18,
    },
    serviceFee: {
      serviceFeeType: "percentage",
      value: 6,
      cap: 0,
    },
    onboardingFee: {
      value: 1500,
    },

    payoutSchedule: {
      days: ["monday", "wednesday", "friday"],
      time: "09:00",
      pendingPayoutTiming: 1,
    },
  },

  riders: [
    {
      vehicleType: "motorcycle",
      commission: {
        commissionType: "percentage",
        value: 30, // platform cut (rider gets 70%)
      },
      perKmFee: 100,
      surgeMultiplier: 1,
      cancellationPenalty: 100,
      deductions: {
        hmo: 0,
        penaltiesEnabled: true,
      },
      payoutSchedule: {
        days: ["monday", "wednesday", "friday"],
        time: "09:00",
        pendingPayoutTiming: 1,
      },
    },
    {
      vehicleType: "bicycle",
      commission: {
        commissionType: "percentage",
        value: 35, // platform cut (rider gets 65%)
      },
      perKmFee: 80,
      surgeMultiplier: 1,
      cancellationPenalty: 100,
      deductions: {
        hmo: 0,
        penaltiesEnabled: true,
      },
      payoutSchedule: {
        days: ["monday", "wednesday", "friday"],
        time: "09:00",
        pendingPayoutTiming: 1,
      },
    },
    {
      vehicleType: "walker",
      commission: {
        commissionType: "percentage",
        value: 40, // platform cut (rider gets 60%)
      },
      perKmFee: 50,
      surgeMultiplier: 1,
      cancellationPenalty: 100,
      deductions: {
        hmo: 0,
        penaltiesEnabled: true,
      },
      payoutSchedule: {
        days: ["monday", "wednesday", "friday"],
        time: "09:00",
        pendingPayoutTiming: 1,
      },
    },
  ],

  rider: {
    payoutSchedule: {
      days: ["monday", "wednesday", "friday"],
      time: "09:00",
      pendingPayoutTiming: 1,
    },
  },

  platform: {
    paymentGateway: {
      percentage: 1.5,
      additionalFlatFee: 100,
      cap: 2000,
    },
    surgeEnabled: false,
  },

  promotionConfig: {
    default: {
      customers: {
        referrer: {
          reward: {
            amount: 500,
            type: "CREDIT_WALLET",
            event: "ORDER.COMPLETED",
            enabled: true,
          },
          passiveReward: {
            amount: 100,
            type: "CREDIT_WALLET",
            event: "ORDER.COMPLETED",
            enabled: true,
            duration: 30,
            threshold: 3000,
          },
        },
        referee: {
          reward: {
            amount: 1000,
            type: "ORDER_DISCOUNT",
            event: "SIGNUP",
            enabled: true,
          },
        },

        // referrerRewardAmount: 1000,
        // refereeRewardAmount: 0,

        // passiveRewards: true,
        // passiveRewardAmount: 100,
        // passiveRewardThreshold: 3000,
        // passiveRewardDuration: 30,

        points: [
          {
            title: "Completed Order",
            value: 5,
            subtitle: "+5 pts per order",
            category: IPointCategory.ORDER_COMPLETED,
            events: ["ORDER.COMPLETED"],
            structure: "daily",
            minOccurrence: 1,
            minValue: 0,
          },
          {
            title: "High-Value Orders",
            subtitle: "+10 pts (₦10,000+)",
            value: 10,
            category: IPointCategory.ORDER_COMPLETED,
            events: ["ORDER.COMPLETED"],
            structure: "daily",
            minOccurrence: 1,
            minValue: 10000,
          },
          {
            title: "5 Consecutive Weekly Orders",
            subtitle: "+25 pts",
            value: 25,
            category: IPointCategory.ORDER_COMPLETED,
            events: ["ORDER.COMPLETED"],
            structure: "weekly",
            minOccurrence: 5,
            minValue: 0,
          },
          {
            title: "7-Days Active Usage Streak",
            subtitle: "+20 pts",
            value: 20,
            category: IPointCategory.BONUS,
            events: ["*"],
            structure: "weekly",
            minOccurrence: 7,
            minValue: 0,
          },
          {
            title: "30-Days Active Usage Streak",
            subtitle: "+90 pts",
            value: 90,
            category: IPointCategory.BONUS,
            events: ["*"],
            structure: "monthly",
            minOccurrence: 30,
            minValue: 0,
          },
        ],

        vendors: {
          referrer: {
            reward: {
              amount: 5000,
              type: "CREDIT_WALLET",
              enabled: true,
              event: "ORDER.COMPLETED",
            },
          },
          referee: {
            reward: {
              amount: 0,
              type: null,
              event: null,
              enabled: false,
            },
          },
        },
      },
      riders: {
        referrer: {
          reward: {
            amount: 0,
            type: null,
            event: null,
            enabled: false,
          },
          passiveReward: {
            amount: 50,
            type: "CREDIT_WALLET",
            event: "DELIVERY.COMPLETED",
            enabled: true,
            duration: 90,
            threshold: 0,
          },
        },

        referee: {
          reward: {
            amount: 0,
            type: null,
            event: null,
            enabled: false,
          },
        },

        // referrerRewardAmount: 0,
        // refereeRewardAmount: 0,

        // passiveRewards: true,
        // passiveRewardAmount: 100,
        // passiveRewardThreshold: 3000,
        // passiveRewardDuration: 30,

        //           Completed Delivery
        // +3 pts
        // 10 Deliveries In A Day
        // +20 pts
        // 100 Deliveries Milestone
        // +50 pts
        // 5 Stars Rating
        // +10 pts per friend
        // 4 Stars Rating
        // +8 pts per friend
        // Active 7 Consecutive Days
        // +20 pts
        // Active 30 Consecutive Days
        // +90 pts

        points: [
          {
            title: "Completed Delivery",
            value: 3,
            subtitle: "+3 pts per delivery",
            category: IPointCategory.DELIVERY_COMPLETED,
            events: ["DELIVERY.COMPLETED"],
            structure: "daily",
            minOccurrence: 1,
            minValue: 0,
          },
          {
            title: "10 Deliveries In A Day",
            subtitle: "+20 pts",
            value: 20,
            category: IPointCategory.DELIVERY_COMPLETED,
            events: ["DELIVERY.COMPLETED"],
            structure: "daily",
            minOccurrence: 10,
            minValue: 0,
          },
          {
            title: "100 Deliveries Milestone",
            subtitle: "+50 pts",
            value: 50,
            category: IPointCategory.DELIVERY_COMPLETED,
            events: ["DELIVERY.COMPLETED"],
            structure: "milestone",
            minOccurrence: 100,
            minValue: 0,
          },
          {
            title: "5 Stars Rating",
            subtitle: "+10 pts per rating",
            value: 10,
            category: IPointCategory.RATING,
            events: ["RATING.GIVEN"],
            structure: "daily",
            minOccurrence: 1,
            minValue: 5,
          },
          {
            title: "4 Stars Rating",
            subtitle: "+5 pts per rating",
            value: 5,
            category: IPointCategory.RATING,
            events: ["RATING.GIVEN"],
            structure: "daily",
            minOccurrence: 1,
            minValue: 4,
          },
          {
            title: "Active 7 Consecutive Days",
            subtitle: "+20 pts",
            value: 20,
            category: IPointCategory.BONUS,
            events: ["*"],
            structure: "weekly",
            minOccurrence: 7,
            minValue: 0,
          },
          {
            title: "Active 30 Consecutive Days",
            subtitle: "+90 pts",
            value: 90,
            category: IPointCategory.BONUS,
            events: ["*"],
            structure: "monthly",
            minOccurrence: 30,
            minValue: 0,
          },
        ],
      },
      vendors: {
        referrer: {
          reward: {
            amount: 5000,
            type: "CREDIT_WALLET",
            event: "SIGNUP",
            enabled: true,
          },
          passiveReward: {
            amount: 0,
            type: null,
            event: null,
            enabled: false,
            duration: 0,
            threshold: 0,
          },
        },
        referee: {
          reward: {
            amount: 0,
            type: null,
            event: null,
            enabled: false,
          },
        },

        // referrerRewardAmount: 5000,
        // refereeRewardAmount: 0,

        // passiveRewards: false,
        // passiveRewardAmount: 0,
        // passiveRewardThreshold: 0,
        // passiveRewardDuration: 0,

        // Completed Order Fulfilled
        // +5 pts per order
        // 50 Fulfilled Orders Milestone
        // +30 pts
        // 100 Fulfilled Orders Milestone
        // +50 pts
        // 5 Stars Rating
        // +15 pts
        // 4 Stars Rating
        // +8 pts
        // Below 4 Stars Rating
        // +0 pts
        // 30 Days Consistency Streak
        // +100 pts
        points: [
          {
            title: "Completed Order",
            value: 5,
            subtitle: "+5 pts per order",
            category: IPointCategory.ORDER_FULFILLMENT,
            events: ["ORDER.COMPLETED"],
            structure: "daily",
            minOccurrence: 1,
            minValue: 0,
          },
          {
            title: "50 Fulfilled Orders Milestone",
            subtitle: "+30 pts",
            value: 30,
            category: IPointCategory.ORDER_FULFILLMENT,
            events: ["ORDER.COMPLETED"],
            structure: "milestone",
            minOccurrence: 50,
            minValue: 0,
          },
          {
            title: "100 Fulfilled Orders Milestone",
            subtitle: "+50 pts",
            value: 50,
            category: IPointCategory.ORDER_FULFILLMENT,
            events: ["ORDER.COMPLETED"],
            structure: "milestone",
            minOccurrence: 100,
            minValue: 0,
          },
          {
            title: "5 Stars Rating",
            subtitle: "+15 pts",
            value: 15,
            category: IPointCategory.RATING,
            events: ["RATING.GIVEN"],
            structure: "daily",
            minOccurrence: 1,
            minValue: 5,
          },
          {
            title: "4 Stars Rating",
            subtitle: "+8 pts",
            value: 8,
            category: IPointCategory.RATING,
            events: ["RATING.GIVEN"],
            structure: "daily",
            minOccurrence: 1,
            minValue: 4,
          },
          {
            title: "Below 4 Stars Rating",
            subtitle: "+0 pts",
            value: 0,
            category: IPointCategory.RATING,
            events: ["RATING.GIVEN"],
            structure: "daily",
            minOccurrence: 1,
            minValue: 0,
          },
          {
            title: "30 Days Consistency Streak",
            subtitle: "+100 pts",
            value: 100,
            category: IPointCategory.BONUS,
            events: ["*"],
            structure: "monthly",
            minOccurrence: 30,
            minValue: 0,
          },
        ],

        customers: {
          referrer: {
            reward: {
              amount: 500,
              type: "CREDIT_WALLET",
              enabled: true,
              event: "ORDER.COMPLETED",
            },
          },

          referee: {
            reward: {
              amount: 1000,
              type: "ORDER_DISCOUNT",
              enabled: true,
              event: "SIGNUP",
            },
          },
        },
      },

      pointRate: 0,
      minThresholdValueToRedeemPoint: 100,
    },
  },
  levelConfig: {
    starter: 0, // 0 – 999 pts
    influencer: 1000, // 1,000 – 3,999 pts
    ambassador: 4000, // 4,000 – 7,999 pts
    champion: 8000, // 8,000 – 12,999 pts
    legend: 13000, // 13,000+ pts (rare & prestigious)
  },
};
