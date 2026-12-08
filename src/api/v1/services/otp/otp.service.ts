import moment from "moment";
import Otp, { IOtp } from "../../models/Otp.model";
import { CustomError, generateOTP } from "../../utils";
import emailEmitter, { EmailEvents } from "../../events/email/email.event";
import TermiService, {
  SmsMessages,
} from "@/api/v1/services/termii/termii.service";
import WhatsappService, {
  acceptedWAStatusTypes,
} from "../whatsapp/whatsapp.service";
import { isDev } from "../../constants";
import logger from "../../utils/logger/logger.util";

class IOtpService {
  async generate(genData: {
    phone?: string;
    email?: string;
    role: string;
    channel?: "wa" | "sms" | "email";
    method?: "phone" | "email";
  }) {
    const foundOtp = await Otp.findOne({
      ...genData,
      createdAt: { $gte: moment().subtract(20, "minutes").toDate() },
    }).sort({ createdAt: -1 });
    if (foundOtp) {
      const otp = await Otp.create({
        code: foundOtp.code,
        ...genData,
        retrys: foundOtp.retrys + 1,
      });
      return otp;
    }

    const code =
      genData.email?.toLowerCase() == "test@quickliapp.com"
        ? 123456
        : generateOTP();
    //   const token = await AuthService.generateVerificationToken(user);
    const otp = await Otp.create({ code: code.toString(), ...genData });
    return otp;
  }

  async generateAndSendVerification(genData: {
    phone?: string;
    email?: string;
    role: string;
    method: "phone" | "email";
    channel?: "wa" | "sms" | "email";
    firstName?: string;
  }) {
    const { channel, method, ...saveData } = genData;
    // Generate OTP
    const otp = await this.generate({ ...saveData, channel, method });
    const deriveFirstName = (name?: string) =>
      name?.trim()?.split(" ")?.[0] ||
      (genData.email ? genData.email.split("@")[0] : "");

    // Send OTP based on channel
    // const channel = genData.channel || (genData.email ? "email" : "sms");
    if (method === "email") {
      emailEmitter.emit(EmailEvents.SEND_DYNAMIC_EMAIL, {
        to: genData.email,
        subject: "Your Quickli Verification Code",
        template: "email_verification", // You may want to use a specific template name
        context: {
          otp: otp.code,
          firstName: deriveFirstName(genData.firstName),
        },
      });
    } else if (method === "phone" && (channel === "sms" || channel === "wa")) {
      await this.sendPhoneOtp({
        phone: genData.phone!,
        code: otp.code,
        channel,
        template: "verification",
        otp,
      });
    }

    return otp;
  }

  async verifyOtp(
    code: string,
    query: { phone?: string; email?: string; role?: any },
  ) {
    const otp = await Otp.findOne({
      code,
      ...query,
    }).sort({ createdAt: -1 });

    if (!otp) {
      throw new CustomError("Your code is invalid or expired!", 400);
    }

    const OTP_EXPIRATION_MINUTES = 10;
    const now = moment();
    const expirationTime = now.diff(otp.createdAt, "minutes");

    if (expirationTime > OTP_EXPIRATION_MINUTES) {
      throw new CustomError("Your code is invalid or expired!", 400);
    }

    await Otp.deleteMany({
      // code
      ...query,
    });

    return true;
  }

  allowedWARetryCount = isDev ? 2 : 1;
  allowedTemplates = ["verification", "passwordReset"];

  async sendPhoneOtp({
    phone,
    message,
    channel,
    code,
    otp,
    template,
    userRole,
  }: {
    phone: string;
    message?: string;
    channel: "wa" | "sms";
    code: string;
    otp?: IOtp;
    template?: "verification" | "login" | "passwordReset";
    userRole?: string;
  }) {
    logger.info("sendPhoneOtp", {
      phone,
      message,
      channel,
      code,
      otp,
      template,
    });

    if (channel === "sms") {
      // //  THIS IS TO BE DISABLED BECAUSE A Whatsapp button has been added to the app. //NOW DISABLED for users
      if (otp && userRole !== "user") {
        if (otp?.retrys < this.allowedWARetryCount) {
          try {
            const { messages } = await WhatsappService.sendOtp(phone, otp.code);

            if (acceptedWAStatusTypes.includes(messages[0].message_status)) {
              return;
            }
          } catch (e) {
            console.log(e);
          }
        }
      }

      await TermiService.send(
        phone,
        message
          ? message
          : template
            ? SmsMessages[template](code, 10)
            : SmsMessages.verification(code, 10),
      );
      return;
    } else if (channel === "wa") {
      await WhatsappService.send(phone, code);
      return;
    }
  }
}

const OtpService = new IOtpService();
export default OtpService;
