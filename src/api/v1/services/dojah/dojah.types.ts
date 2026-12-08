export interface DojahSessionUrlParams {
  // widget_id: string;
  user_data?: {
    first_name?: string | null;
    middle_name?: string | null;
    last_name?: string | null;
    email?: string | null;
    dob?: string | null;
  };
  metadata?: { [key: string]: string | number | boolean | null };
  referenceId?: string;
}

export type DojahWebhookStatus = "Completed" | "Pending" | "Failed";

export enum DojahWebhookStatusEnum {
  Completed = "Completed",
  Pending = "Pending",
  Failed = "Failed",
}

export interface DojahWebhookPayload {
  aml?: {
    status: boolean;
  };
  data?: {
    id?: {
      data?: {
        id_url?: string;
        id_data?: {
          extras?: string;
          last_name?: string;
          first_name?: string;
          mrz_status?: string;
          date_issued?: string;
          expiry_date?: string;
          middle_name?: string;
          nationality?: string;
          date_of_birth?: string;
          document_type?: string;
          document_number?: string;
        };
        back_url?: string;
      };
      status?: boolean;
      message?: string;
    };
    email?: {
      data?: {
        email?: string;
      };
      status?: boolean;
      message?: string;
    };
    index?: {
      data?: Record<string, any>;
      status?: boolean;
      message?: string;
    };
    selfie?: {
      data?: {
        selfie_url?: string;
        match_score?: number | null;
        liveness_score?: number | null;
      };
      status?: boolean;
      message?: string;
    };
    user_data?: {
      data?: {
        dob?: string;
        email?: string;
        last_name?: string;
        first_name?: string;
      };
      status?: boolean;
      message?: string;
    };
  };
  id_url?: string;
  status?: boolean;
  message?: string;
  back_url?: string;
  metadata?: {
    ipinfo?: {
      as?: string;
      isp?: string;
      lat?: number;
      lon?: number;
      org?: string;
      zip?: string;
      city?: string;
      proxy?: boolean;
      query?: string;
      mobile?: boolean;
      status?: string;
      country?: string;
      hosting?: boolean;
      district?: string;
      timezone?: string;
      region_name?: string;
    };
    userId?: string;
    device_info?: string;
    [key: string]: any;
  };
  widget_id?: string;
  selfie_url?: string;
  reference_id?: string;
  verification_url?: string;
  verification_mode?: string;
  verification_type?: string;
  verification_value?: string;
  verification_status?: DojahWebhookStatus;
}
