import { ICart } from "../../models/Cart.model";
import { ICartExtended } from "../cart/cart.service";

export enum PaystackWebhookEvents {
  // Charge events
  ChargeSuccess = "charge.success",
  ChargeFailure = "charge.failure",
  ChargePending = "charge.pending",

  // Transfer events
  TransferSuccess = "transfer.success",
  TransferFailed = "transfer.failed",
  TransferReversed = "transfer.reversed",

  // Refund events
  RefundProcessed = "refund.processed",
  RefundFailed = "refund.failed",
}

export interface PaystackWebhookEvent {
  event: string;
  data: PaystackWebhookData & PaystackWebhookTransferData;
}

export interface PaystackWebhookData {
  id: number;
  domain: string;
  status: string;
  reference: string;
  amount: number;
  message: string | null;
  gateway_response: string;
  paid_at: string;
  created_at: string;
  channel: string;
  currency: string;
  ip_address: string;
  metadata: PaystackWebhookMetadata;
  fees_breakdown: any | null;
  log: any | null;
  fees: number;
  fees_split: any | null;
  authorization: PaystackWebhookAuthorization;
  customer: PaystackWebhookCustomer;
  plan: Record<string, any>;
  subaccount: Record<string, any>;
  split: Record<string, any>;
  order_id: string | null;
  paidAt: string;
  requested_amount: number;
  pos_transaction_data: any | null;
  source: PaystackWebhookSource;
}

export interface PaystackWebhookMetadata extends PaymentMetadata {
  userId: string;
  paymentEvent: string;
  custom_fields: PaystackWebhookCustomField[];
  [key: string]: any;
}

export interface PaystackWebhookCustomField {
  display_name: string;
  variable_name: string;
  value: string;
}

export interface PaystackWebhookAuthorization {
  authorization_code: string;
  bin: string;
  last4: string;
  exp_month: string;
  exp_year: string;
  channel: string;
  card_type: string;
  bank: string;
  country_code: string;
  brand: string;
  reusable: boolean;
  signature: string;
  account_name: string | null;
  receiver_bank_account_number: string | null;
  receiver_bank: string | null;
}

export interface PaystackWebhookCustomer {
  id: number;
  first_name: string | null;
  last_name: string | null;
  email: string;
  customer_code: string;
  phone: string | null;
  metadata: any;
  risk_action: string;
  international_format_phone: string | null;
}

export interface PaystackWebhookSource {
  type: string;
  source: string;
  entry_point: string;
  identifier: string | null;
}

interface PaymentMetadata {
  userId: string;
  paymentEvent: string;
  paymentSummary: {
    subtotal: number;
    deliveryFee: number;
    serviceFee: number;
    tip: number;
    total: number;
    [key: string]: any;
  };
  dropoff?: {
    lat: number;
    lng: number;
    address: string;
    city: string;
    country: string;
    placeId?: string;
  };
  carts: ICartExtended[];
  deliveryType: string;
  custom_fields: PaystackWebhookCustomField[];
}

export interface PaystackWebhookTransferData {
  amount: number;
  createdAt: string;
  currency: string;
  domain: string;
  failures: any | null;
  id: number;
  integration: {
    id: number;
    is_live: boolean;
    business_name: string;
    logo_path: string | null;
  };
  reason: string;
  reference: string;
  source: string;
  source_details: any | null;
  status: string;
  titan_code: any | null;
  transfer_code: string;
  transferred_at: string | null;
  updatedAt: string;
  recipient: {
    active: boolean;
    createdAt: string;
    currency: string;
    description: string;
    domain: string;
    email: string | null;
    id: number;
    integration: number;
    metadata: any | null;
    name: string;
    recipient_code: string;
    type: string;
    updatedAt: string;
    is_deleted: boolean;
    details: {
      authorization_code: string | null;
      account_number: string;
      account_name: string | null;
      bank_code: string;
      bank_name: string;
    };
  };
  session: {
    provider: string | null;
    id: string | null;
  };
  fee_charged: number;
  gateway_response: string | null;
}
