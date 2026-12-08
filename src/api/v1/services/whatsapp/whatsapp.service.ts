import axios, { AxiosInstance } from "axios";
import EventEmitter from "node:events";
import { replaceDynamicUrl } from "../../utils/url";
import ENV from "../../constants/env.constant";
import { CustomError } from "../../utils";
import logger from "../../utils/logger/logger.util";
import { isDev } from "../../constants";

const PHONEID = ENV.WHATSAPP_PHONE_ID!; //. "1028740330313329"

interface MessagesResponse {
  messaging_product: string;
  contacts: { input: string; wa_id: string }[];
  messages: {
    id: string;
    message_status: "accepted";
  }[];
}

export const acceptedWAStatusTypes = ["accepted", "sent", "delivered"];

// {
//   messaging_product: 'whatsapp',
//   contacts: [ { input: '2349025649213', wa_id: '2349025649213' } ],
//   messages: [
//     {
//       id: 'wamid.HBgNMjM0OTAyNTY0OTIxMxUCABEYEkFDRUQxQjg0RUU5MEUxMTMxRQA=',
//       message_status: 'accepted'
//     }
//   ]
// }

enum WhatsappEvents {
  sendOtp = "send/otp",
}

class WhatsappServiceImpl extends EventEmitter {
  private baseURL = "https://graph.facebook.com/v22.0";

  private endpoints = {
    massaging: "/:phone_id/messages",
  };

  private config = {
    baseURL: this.baseURL,
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${ENV.WHATSAPP_ACCESS_TOKEN}`,
    },
  };
  private axios: AxiosInstance;

  constructor() {
    super();
    this.axios = axios.create(this.config);

    // Setup error handler for all axios instances
    const errorHandler = (error: any) => {
      // You can customize this error handler as needed
      // For now, just log and rethrow
      console.error(
        "WhatsappServiceImpl Axios Error:",
        error?.response?.data || error.message || error,
      );
      return Promise.reject(error);
    };

    this.axios.interceptors.response.use((response) => response, errorHandler);

    //     WhatsappServiceImpl Axios Error: {
    //   error: {
    //     message: '(#132001) Template name does not exist in the translation',
    //     type: 'OAuthException',
    //     code: 132001,
    //     error_data: {
    //       messaging_product: 'whatsapp',
    //       details: 'template name (otp) does not exist in en_US'
    //     },
    //     fbtrace_id: 'AE-f9RsVkxSwnJ8cRx_XIXi'
    //   }
    // }

    this.on(WhatsappEvents.sendOtp, async (to: string, code: string) => {
      await this.sendOtp(to, code);
    });
  }

  async sendOtp(to: string, code: string) {
    // if (process.env.NODE_ENV === "development") {
    //   return {};
    // }

    try {
      const payload = {
        messaging_product: "whatsapp",
        to: to,
        type: "template",
        template: {
          name: "otp",
          language: {
            code: "en_US",
          },
          components: [
            {
              type: "body",
              parameters: [
                {
                  type: "text",
                  text: code,
                },
              ],
            },
            {
              type: "button",
              sub_type: "url",
              index: 0,
              parameters: [
                {
                  type: "text",
                  text: code,
                },
              ],
            },
          ],
        },
      };

      // const textPayload = {
      //   messaging_product: "whatsapp",
      //   to: to,
      //   type: "text",
      //   text: {
      //     body: `Your OTP is: ${code}`,
      //   },
      // };

      const res = await this.axios.post<MessagesResponse>(
        replaceDynamicUrl(this.endpoints.massaging, {
          phone_id: PHONEID,
        }),
        payload,
      );

      // if (isDev)
      // logger.info("WA:", res.data);
      return res.data;
    } catch (error: any) {
      console.error(
        "WhatsappServiceImpl Axios Error:",
        error?.response?.data || error.message || error,
      );

      if (error?.response?.data?.error?.message)
        throw new CustomError(error.response.data.error.message, 400);

      throw new CustomError("Something went wrong", 500);
    }
  }

  async send(to: string, code: string) {
    this.emit(WhatsappEvents.sendOtp, to, code);
  }
}

const WhatsappService = new WhatsappServiceImpl();
export default WhatsappService;
