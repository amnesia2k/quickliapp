import axios, { AxiosInstance } from "axios";
import { CustomError } from "@/api/v1/utils";
import ENV from "../../constants/env.constant";
import EventEmitter from "node:events";

interface SmsReq {
  to: string;
  from: string;
  sms: string;
  type: string;
  channel: string;
  api_key: string;
}

export enum SmsTemplates {
  verification = "verification",
  login = "login",
  passwordReset = "passwordReset",
}

export const SmsMessages = {
  [SmsTemplates.verification]: (code: string, expiry = 5) =>
    `Your QuickliApp verification code is ${code}. It expires in ${expiry} minutes`,
  [SmsTemplates.login]: (code: string, expiry = 5) =>
    `Your QuickliApp login code is ${code}. It expires in ${expiry} minutes`,
  [SmsTemplates.passwordReset]: (code: string, expiry = 5) =>
    `Your QuickliApp recovery code is ${code}. It expires in ${expiry} minutes`,
};

const TermiEvents = {
  sendSms: "send/sms",
};
class TermiServices extends EventEmitter {
  private endpoints = {
    sendSms: "https://v3.api.termii.com/api/sms/send",
  };

  private config = {
    headers: {
      "Content-Type": "application/json",
      "cache-control": "no-cache",
    },
  };
  private axios: AxiosInstance;

  constructor() {
    super();
    this.axios = axios.create(this.config);

    this.on(TermiEvents.sendSms, async (to: string, sms: string) => {
      try {
        await this.sendSms(to, sms);
      } catch (e) {}
    });
  }

  getData(data: Partial<SmsReq>) {
    return {
      ...data,
      from: "N-Alert", // "QuickliApp",
      type: "plain",
      channel: "dnd", //"dnd",
      api_key: ENV.TERMII_API_KEY,
    } as SmsReq;
  }

  async sendSms(to: string, sms: string) {
    if (process.env.NODE_ENV === "development") {
      return;
    }

    try {
      const res = await axios.post(
        this.endpoints.sendSms,
        this.getData({
          to,
          sms,
        }),
      );

      // console.log(res.data);

      return res.data;
    } catch (e: any) {
      console.log(e.response?.data || e.response);
      if (e.response.data.message)
        throw new CustomError(e.response.data.message, 400);

      throw new CustomError("Something went wrong", 500);
    }
  }

  async send(to: string, sms: string) {
    this.emit(TermiEvents.sendSms, to, sms);
  }
}

const TermiService = new TermiServices();
export default TermiService;

// to:"+2348138185912",
// sms:  "Hello, here is your code from Quickli App",
// from: "QuickliApp",
// type: "plain",
// channel: "dnd", //"dnd",
// api_key: ENV.TERMII_API_KEY,

// {
//   code: 'ok',
//   balance: 4643.46,
//   message_id: '3017595012324116516692065',
//   message: 'Successfully Sent',
//   user: 'John Adeyemi',
//   message_id_str: '3017595012324116516692065'
// }
