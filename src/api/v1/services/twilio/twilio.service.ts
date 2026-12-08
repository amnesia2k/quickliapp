import { CustomError } from "@/api/v1/utils";
import twilio, { Twilio } from "twilio";
import ENV from "../../constants/env.constant";

interface TwilioError extends Error {
  code?: number;
  status?: number;
  moreInfo?: string;
}
class TwilioServiceImpl {
  private twilio: Twilio;
  constructor() {
    this.twilio = twilio(ENV.TWILIO_ACCOUNT_SID, ENV.TWILIO_AUTH_TOKEN);
  }

  private isTwilioError(error: unknown): error is TwilioError {
    return typeof error === "object" && error !== null && "code" in error;
  }
  async sendSms(to: string, sms: string) {
    try {
      const response = await this.twilio.messages.create({
        to,
        from: ENV.TWILIO_PHONE_NUMBER,
        body: sms,
      });
      console.log(response);
      // check if the message failed
      if (!response) {
        throw new CustomError("Failed to send message", 500);
      }
    } catch (e: unknown) {
      console.log(e);
      if (this.isTwilioError(e)) {
        throw new CustomError(e.message, 500);
      }
      throw new CustomError("Something went wrong", 500);
    }
  }
}

const TwilioService = new TwilioServiceImpl();
export const TwilioServiceInstance = TwilioService;
export default TwilioService;
