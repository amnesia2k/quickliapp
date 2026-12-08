export interface PaystackResponse {
  status: boolean;
  message: string;
  data: PaystackVerificationData;
}

export interface PaystackVerificationData {
  id: number;
  domain: string;
  status: string;
  reference: string;
  receipt_number: null;
  amount: number;
  message: null;
  gateway_response: string;
  paid_at: string;
  created_at: Date;
  channel: string;
  currency: string;
  ip_address: string;
  metadata: Metadata;
  log: null;
  fees: number;
  fees_split: null;
  authorization: Authorization;
  customer: Customer;
  plan: null;
  split: Authorization;
  order_id: null;
  paidAt: null;
  createdAt: Date;
  requested_amount: number;
  pos_transaction_data: null;
  source: null;
  fees_breakdown: null;
  transaction_date: Date;
  plan_object: Authorization;
  subaccount: Authorization;
}

export interface Authorization {}

export interface Customer {
  id: number;
  first_name: null;
  last_name: null;
  email: string;
  customer_code: string;
  phone: null;
  metadata: null;
  risk_action: string;
  international_format_phone: null;
}

export interface Metadata {
  uid: string;
  type: string;
}

// initialize transacionts
export interface IInitializeTransactionOptions {
  email: string;
  amount: string;
  metadata: Metadata;
  [key: string]: any;
}

export interface Metadata {
  type: string;
  [key: string]: any;
}

// transfers

export interface ICreateTransferRecipientOptions {
  type: string;
  name: string;
  account_number: string;
  bank_code: string;
  currency: string;
  email?: string;
  metadata?: {
    [key: string]: any;
  };
}

export interface ITransferRecipientResponse {
  status: boolean;
  message: string;
  data: ITransferRecipientData;
}

export interface ITransferRecipientData {
  active: boolean;
  createdAt: Date;
  currency: string;
  domain: string;
  id: number;
  integration: number;
  name: string;
  recipient_code: string;
  type: string;
  updatedAt: Date;
  is_deleted: boolean;
  details: ITransferRecipientDetails;
}

export interface ITransferRecipientDetails {
  authorization_code: null;
  account_number: string;
  account_name: string;
  bank_code: string;
  bank_name: string;
}

export interface ITransferOptions {
  source: string;
  reason: string;
  amount: number;
  recipient: string;
}

export interface ITransferResponse {
  status: boolean;
  message: string;
  data: ITransferResponseData;
}

export interface ITransferResponseData {
  amount: number;
  createdAt: string;
  currency: string;
  domain: string;
  failures: null;
  id: number;
  integration: number;
  reason: string;
  reference: string;
  source: string;
  source_details: null;
  status: string;
  titan_code: null;
  transfer_code: string;
  request: number;
  transferred_at: null;
  updatedAt: Date;
  recipient: ITransferResponseDataRecipient;
  session: ITransferResponseDataSession;
  fee_charged: number;
  fees_breakdown: null;
}

export interface ITransferResponseDataRecipient {
  active: boolean;
  createdAt: Date;
  currency: string;
  description: null;
  domain: string;
  email: string;
  id: number;
  integration: number;
  metadata: {
    [key: string]: any;
  };
  name: string;
  recipient_code: string;
  type: string;
  updatedAt: Date;
  is_deleted: boolean;
  isDeleted: boolean;
  details: ITransferResponseDataRecipientDetails;
}

export interface ITransferResponseDataRecipientDetails {
  authorization_code: null;
  account_number: string;
  account_name: string;
  bank_code: string;
  bank_name: string;
}

export interface ITransferResponseDataSession {
  provider: null;
  id: null;
}
