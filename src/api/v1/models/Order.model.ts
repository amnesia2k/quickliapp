import {
  ObjectId,
  Schema,
  model,
  Document,
  PaginateModel,
  AggregatePaginateModel,
} from "mongoose";
import { IChoiceGroup } from "./Product.model";
import { ILocation } from "../utils/types/location.type";
import aggregatePaginate from "mongoose-aggregate-paginate-v2";
import mongoosePaginate from "mongoose-paginate-v2";
import OrderService from "../services/order/order.service";
import {
  CheckoutSummary,
  RiderPayout,
  VendorPayout,
} from "../services/estimate/estimate.service";

export interface OrderItem {
  productId: ObjectId;
  name: string;
  slug?: string;
  categoryId: ObjectId;
  images: string[];
  price: number;
  currency: string;
  discount?: number;
  productType: "fixed" | "on-demand";
  quantity: number;
  subtotal: number;
  variants?: IChoiceGroup[];
  options?: IChoiceGroup[];
}

export type OrderStatus =
  | "awaiting"
  | "accepted"
  | "ready"
  | "completed"
  | "canceled"
  | "rider:accepted"
  | "rider:at-vendor"
  | "rider:searching"
  | "rider:picked-up-order"
  | "rider:in-transit"
  | "rider:arrived"
  | "rider:dropped-off-order";

const OrderItemSchema = new Schema<OrderItem>(
  {
    productId: { type: Schema.Types.ObjectId, ref: "Product", required: true },
    name: { type: String, required: true },
    categoryId: {
      type: Schema.Types.ObjectId,
      ref: "Category",
      required: true,
    },
    price: { type: Number, required: true },
    currency: { type: String, required: true },
    discount: { type: Number },
    productType: { type: String, enum: ["fixed", "on-demand"], required: true },
    quantity: { type: Number, required: true },
    subtotal: { type: Number, required: true },
    variants: { type: Array, default: [] },
    options: { type: Array, default: [] },
  },
  { _id: false },
);

export interface IOrder extends Document {
  orderId: string;
  userId: ObjectId;
  customer: { name: string; phoneNumber: string };
  businessId: ObjectId;
  deliveryCode: string;
  outletId: ObjectId;
  deliveryType: "walk-in" | "delivery";
  payment: {
    status: "successful" | "failed" | "pending";
    method: "wallet" | "online" | "cash";
    channel: "card" | "bank_transfer" | "bank" | "ussd";
    amount: number;
    currency: string;
  };
  transactionId?: ObjectId;
  status: string;
  timeline: { status: string; timestamp: Date }[];
  items: OrderItem[];
  total: number;
  canceledBy?: string;
  canceledById?: string;
  cancelationReason?: string;

  deliveryId: ObjectId;

  pickup: ILocation;
  dropoff: ILocation;

  isDeleted?: boolean;
  userRefunded?: boolean;
  userRefundedAt?: Date;
  createdAt: Date;
  updatedAt: Date;

  meta: {
    checkoutSummary: CheckoutSummary;
    payoutSummary: {
      vendor: VendorPayout;
      rider: RiderPayout;
    };
  };

  couponDiscount?: number; // Discount from coupon/referral
  itemDiscount?: number; // Total product-level discount
  appliedCoupons?: string[]; // IDs of ActivatedCoupons used
}

const OrderSchema = new Schema<IOrder>(
  {
    orderId: { type: String, required: true, unique: true },
    userId: { type: Schema.Types.ObjectId, ref: "User" },
    customer: {
      name: { type: String },
      phoneNumber: { type: String },
    },
    businessId: {
      type: Schema.Types.ObjectId,
      ref: "Business",
      required: true,
    },
    deliveryCode: {
      type: String,
      default: () => OrderService.generateDeliveryCode(),
    },
    outletId: { type: Schema.Types.ObjectId, ref: "Outlet", required: true },
    deliveryType: {
      type: String,
      enum: ["walk-in", "delivery"],
      required: true,
    },
    payment: {
      status: {
        type: String,
        enum: ["successful", "failed", "pending"],
        default: "pending",
      },
      channel: {
        type: String,
        enum: ["card", "bank_transfer", "bank", "ussd"],
      },
      method: {
        type: String,
        enum: ["wallet", "online", "cash"],
      },
      amount: { type: Number },
      currency: { type: String, default: "NGN" },
    },
    transactionId: { type: Schema.Types.ObjectId, ref: "Transaction" },
    deliveryId: { type: Schema.Types.ObjectId, ref: "Delivery" },

    pickup: {
      lat: { type: Number },
      lng: { type: Number },
      address: { type: String },
      city: { type: String },
      state: { type: String },
      country: { type: String },
      placeId: { type: String },
    },
    dropoff: {
      lat: { type: Number },
      lng: { type: Number },
      address: { type: String },
      city: { type: String },
      state: { type: String },
      country: { type: String },
      placeId: { type: String },
    },
    status: {
      type: String,
      enum: [
        "awaiting",
        "accepted",
        "ready",
        "completed",
        "canceled",
        "rider:accepted",
        "rider:at-vendor",
        "rider:in-transit",
        "rider:searching",
        "rider:picked-up-order",
        "rider:arrived",
        "rider:dropped-off-order",
      ],
      default: "awaiting",
      required: true,
    },
    canceledBy: String,
    canceledById: { type: Schema.Types.ObjectId },
    cancelationReason: String,
    timeline: [
      {
        status: { type: String, required: true },
        timestamp: { type: Date, required: true, default: () => Date.now() },
      },
    ],
    items: { type: [OrderItemSchema], required: true },
    total: { type: Number, required: true },
    isDeleted: { type: Boolean, default: false },
    userRefunded: { type: Boolean, default: false },
    userRefundedAt: { type: Date },
    couponDiscount: { type: Number },
    itemDiscount: { type: Number },
    appliedCoupons: [{ type: String }],

    meta: {
      // checkoutSummary: { no need for this any more....
      //   type: {
      //     amountExcludingVat: { type: Number },
      //     totalVat: { type: Number },
      //     serviceFee: { type: Number },
      //     deliveryFee: { type: Number },
      //     riderTip: { type: Number },
      //     paymentGatewayFee: { type: Number },
      //     totalPayable: { type: Number },
      //   },
      //   required: false,
      // },
      payoutSummary: {
        type: {
          vendor: {
            vatMode: { type: String, enum: ["inclusive", "exclusive"] },
            grossSales: { type: Number },
            netSales: { type: Number },
            vatAmount: { type: Number },

            // Quickli platform commission
            commission: {
              commissionType: { type: String, enum: ["percentage", "flat"] },
              value: { type: Number },
              amount: { type: Number },
            },

            serviceFee: { type: Number },

            // Vendor profit & payout
            vendorGrossProfit: { type: Number },
            vatOnVendorProfit: { type: Number },
            vatOnCommission: { type: Number },
            payoutAmount: { type: Number },

            // Accounting-only
            commissionWht: { type: Number },
          },
          rider: {
            vehicleType: { type: String },
            distanceKm: { type: Number },
            baseFee: { type: Number },
            perKmFee: { type: Number },
            grossDeliveryFee: { type: Number },
            riderTip: { type: Number },
            commission: {
              commissionType: { type: String, enum: ["percentage", "flat"] },
              value: { type: Number },
              amount: { type: Number },
            },
            payoutAmount: { type: Number },
          },
        },
        required: false,
        default: undefined,
      },
    },
  },
  { timestamps: true },
);

OrderSchema.methods.toJSON = function () {
  const order = this.toObject();
  delete order.meta;
  return order;
};

/**
 * Pre-save hook
 * Adds to timeline when status changes OR on creation
 */
OrderSchema.pre<IOrder>("save", function (next) {
  if (this.isNew) {
    // First creation → push initial status
    this.timeline.push({ status: this.status, timestamp: new Date() });
  } else if (this.isModified("status")) {
    // Status updated → log in timeline
    this.timeline.push({ status: this.status, timestamp: new Date() });
  }
  next();
});

/**
 * Pre-findOneAndUpdate hook
 * Ensures timeline logs are added when status updates via findOneAndUpdate
 */
OrderSchema.pre<any>("findOneAndUpdate", async function (next) {
  const update = this.getUpdate() as any;
  if (update?.status) {
    this.updateOne({
      $push: { timeline: { status: update.status, timestamp: new Date() } },
    });
  }
  next();
});

OrderSchema.plugin(mongoosePaginate);
OrderSchema.plugin(aggregatePaginate);

export interface IOrderModel
  extends PaginateModel<IOrder>, AggregatePaginateModel<IOrder> {}

const Order = model<IOrder, IOrderModel>("Order", OrderSchema);
export default Order;
