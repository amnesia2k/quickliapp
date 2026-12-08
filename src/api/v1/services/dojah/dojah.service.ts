import axios, { AxiosInstance } from "axios";
import { DIGIT_API_KEY } from "../../constants/kyc.constant";
import { DojahSessionUrlParams } from "./dojah.types";
import ENV from "../../constants/env.constant";
import { DOJAH_WIDGET_ID } from "../../constants/dojah.constant";

class DojahServiceImpl {
  // baseURL = "https://verification.didit.me/v2";

  redirectUrl = "https://standard.paystack.co/close";

  endpoints = {
    session: "/session",
  };

  // axios: AxiosInstance;
  // constructor() {
  //   this.axios = axios.create({
  //     baseURL: this.baseURL,
  //     headers: {
  //       "x-api-key": DIGIT_API_KEY,
  //     },
  //   });

  //   this.axios.interceptors.response.use(
  //     (res) => res,
  //     (error: any) => new Promise(error),
  //   );
  // }

  // async createSession(data) {
  //   const res = await this.axios.post(
  //     this.endpoints.session,
  //     data,
  //   );
  //   return res.data;
  // }

  /**
   * Builds a Dojah session URL from passed data.
   */
  async getUrlFromData(data: DojahSessionUrlParams) {
    const baseUrl = "https://identity.dojah.io/";

    const params = new URLSearchParams();

    params.append("widget_id", DOJAH_WIDGET_ID);

    if (data.user_data) {
      Object.entries(data.user_data).forEach(([key, value]) => {
        if (value !== undefined && value !== null) {
          params.append(`user_data[${key}]`, String(value));
        }
      });
    }

    if (data.metadata) {
      Object.entries(data.metadata).forEach(([key, value]) => {
        if (value !== undefined && value !== null) {
          params.append(`metadata[${key}]`, String(value));
        }
      });
    }

    if (data.referenceId) {
      params.append("reference_id", String(data.referenceId));
    }

    return `${baseUrl}?${params.toString()}`;
  }
}

const DojahService = new DojahServiceImpl();
export default DojahService;
