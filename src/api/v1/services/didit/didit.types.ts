export interface CreateSessionRequest {
  workflow_id: string; // Required: ID of the workflow to use

  vendor_data?: string; // Vendor or user tracking ID (e.g., UUID, email)
  callback?: string; // Redirect URL after verification completes
  callback_method?: string;

  metadata?: {
    [key: string]: string | number | boolean | null;
  }; // Optional metadata (not visible to user)

  language?: SupportedLanguage | null; // Language for verification interface

  contact_details?: {
    email?: string;
    send_notification_emails?: boolean;
    email_lang?: SupportedLanguage;
    phone?: string; // E.164 format e.g. "+14155552671"
  };

  expected_details?: {
    first_name?: string;
    last_name?: string;
    date_of_birth?: string; // Format: YYYY-MM-DD
    gender?: "M" | "F" | null;
    nationality?: string; // ISO 3166-1 alpha-3
    country?: string; // ISO 3166-1 alpha-3
    address?: string;
    identification_number?: string;
    ip_address?: string; // IPv4
  };

  portrait_image?: string; // Base64 image (max 1MB)
}

export type SupportedLanguage =
  | "en"
  | "ar"
  | "bg"
  | "ca"
  | "cnr"
  | "cs"
  | "da"
  | "de"
  | "el"
  | "es"
  | "et"
  | "fa"
  | "fi"
  | "fr"
  | "he"
  | "hi"
  | "hr"
  | "hu"
  | "hy"
  | "id"
  | "it"
  | "ja"
  | "ka"
  | "ko"
  | "lt"
  | "lv"
  | "mk"
  | "ms"
  | "nl"
  | "no"
  | "pl"
  | "pt-BR"
  | "pt"
  | "ro"
  | "ru"
  | "sk"
  | "sl"
  | "so"
  | "sr"
  | "sv"
  | "th"
  | "tr"
  | "uk"
  | "uz"
  | "vi"
  | "zh-CN"
  | "zh-TW"
  | "zh";

export interface CreateSessionResponse {
  session_id: string; // UUID
  session_number: number;
  session_token: string;
  vendor_data: string;
  metadata: {
    // user_type?: string;
    // account_id?: string;
    [key: string]: any;
  };
  status: "Not Started" | "In Review" | "Approved" | "Declined";
  workflow_id: string; // UUID
  callback: string; // URL
  url: string; // Verification flow URL
}

export type DiditWebhookStatus =
  | "In Progress"
  | "Declined"
  | "Approved"
  | "In Review";
export enum DiditWebhookStatusEnum {
  inProgress = "In Progress",
  Declined = "Declined",
  Approved = "Approved",
  inReview = "In Review",
}
export interface DiditWebhookWarning {
  additional_data: any | null;
  feature: string;
  log_type: string;
  long_description: string;
  risk: string;
  short_description: string;
}

export interface DiditWebhookDistance {
  direction: string;
  distance: number;
}

export interface DiditWebhookLocation {
  latitude: number;
  longitude: number;
}

export interface DiditWebhookLocationsInfo {
  id_document: {
    distance_from_ip?: DiditWebhookDistance;
    distance_from_poa_document?: DiditWebhookDistance | null;
    location: DiditWebhookLocation | null;
  };
  ip: {
    distance_from_id_document?: DiditWebhookDistance;
    distance_from_poa_document?: DiditWebhookDistance | null;
    location: DiditWebhookLocation | null;
  };
  poa_document: {
    distance_from_id_document?: DiditWebhookDistance | null;
    distance_from_ip?: DiditWebhookDistance | null;
    location: DiditWebhookLocation | null;
  };
}

export interface DiditWebhookIdVerification {
  address: string | null;
  age: number;
  back_image: string | null;
  back_video: string | null;
  date_of_birth: string;
  date_of_issue: string;
  document_number: string;
  document_type: string;
  expiration_date: string;
  extra_fields: { [key: string]: any };
  extra_files: any[];
  first_name: string;
  formatted_address: string | null;
  front_image: string | null;
  front_video: string | null;
  full_back_image: string | null;
  full_front_image: string | null;
  full_name: string;
  gender: string;
  issuing_state: string;
  issuing_state_name: string;
  last_name: string;
  marital_status: string;
  nationality: string;
  parsed_address: string | null;
  personal_number: string;
  place_of_birth: string;
  portrait_image: string | null;
  status: DiditWebhookStatus;
  warnings: DiditWebhookWarning[];
}

export interface DiditWebhookFaceMatch {
  score: number;
  source_image: string;
  source_image_session_id: string | null;
  status: DiditWebhookStatus;
  target_image: string;
  warnings: DiditWebhookWarning[];
}

export interface DiditWebhookLiveness {
  age_estimation: number;
  matches: any[];
  method: string;
  reference_image: string;
  score: number;
  status: DiditWebhookStatus;
  video_url: string | null;
  warnings: DiditWebhookWarning[];
}

export interface DiditWebhookIpAnalysis {
  browser_family: string;
  device_brand: string;
  device_model: string;
  ip_address: string;
  ip_city: string;
  ip_country: string;
  ip_country_code: string;
  ip_state: string;
  is_data_center: boolean;
  is_vpn_or_tor: boolean;
  isp: string;
  latitude: number;
  locations_info: DiditWebhookLocationsInfo;
  longitude: number;
  organization: string;
  os_family: string;
  platform: string;
  status: DiditWebhookStatus;
  time_zone: string;
  time_zone_offset: string;
  warnings: DiditWebhookWarning[];
}

export interface DiditWebhookDecision {
  aml: any | null;
  callback: any | null;
  contact_details: any | null;
  created_at: string; // ISO string
  database_validation: any | null;
  email: string | null;
  expected_details: { [key: string]: any };
  face_match: DiditWebhookFaceMatch;
  features: string[];
  id_verification: DiditWebhookIdVerification;
  ip_analysis: DiditWebhookIpAnalysis;
  liveness: DiditWebhookLiveness;
  metadata: any | null;
  nfc: any | null;
  phone: any | null;
  poa: any | null;
  questionnaire: any | null;
  reviews: any[];
  session_id: string;
  session_number: number;
  session_url: string;
  status: DiditWebhookStatus;
  vendor_data: string;
  workflow_id: string;
}

export interface DiditWebhookBody {
  created_at: number;
  session_id: string;
  status: DiditWebhookStatus;
  timestamp: number;
  vendor_data: string;
  webhook_type: string;
  workflow_id: string;
  decision?: DiditWebhookDecision;
}
