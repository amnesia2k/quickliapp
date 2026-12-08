import axios, { AxiosInstance } from "axios";
import { CreateSessionRequest, CreateSessionResponse } from "./didit.types";
import { DIGIT_API_KEY } from "../../constants/kyc.constant";

class DiditServiceImpl {
  baseURL = "https://verification.didit.me/v2";

  redirectUrl = "https://standard.paystack.co/close";

  endpoints = {
    session: "/session",
  };

  axios: AxiosInstance;
  constructor() {
    this.axios = axios.create({
      baseURL: this.baseURL,
      headers: {
        "x-api-key": DIGIT_API_KEY,
      },
    });

    this.axios.interceptors.response.use(
      (res) => res,
      (error: any) => new Promise(error),
    );
  }

  async createSession(data: CreateSessionRequest) {
    const res = await this.axios.post<CreateSessionResponse>(
      this.endpoints.session,
      data,
    );
    return res.data;
  }

  getUrlFromToken(token: string) {
    return `https://verify.didit.me/en/session/${token}`;
  }
}

const DiditService = new DiditServiceImpl();
export default DiditService;
