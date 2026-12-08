// import { SYSTEM_REPORT_EMAILS } from "@/constants";
import EventEmitter from "node:events";
import EmailService from "../../services/mailing";
import ENV from "@/api/v1/constants/env.constant";

class EmailEmitter extends EventEmitter {}

export enum EmailEvents {
  SEND_DYNAMIC_EMAIL = "SEND_DYNAMIC_EMAIL",
  SEND_STATIC_EMAIL = "SEND_STATIC_EMAIL",
  SEND_URGENT_NOTIFICATION = "SEND_URGENT_NOTIFICATION",
}

const emailEmitter = new EmailEmitter();

// emailEmitter.on(
//   EmailEvents.SEND_URGENT_NOTIFICATION,
//   async ({ title, content }: { title: string; content: string }) => {
//     await sendDynamicEmail(title, SYSTEM_REPORT_EMAILS, content);
//   },
// );

emailEmitter.on(
  EmailEvents.SEND_DYNAMIC_EMAIL,
  async ({
    to,
    subject,
    template,
    context,
    from,
    cc,
    bcc,
    replyTo,
    attachments,
  }: {
    to: string | string[];
    subject: string;
    template: string;
    context?: Record<string, any>;
    from?: string;
    cc?: string | string[];
    bcc?: string | string[];
    replyTo?: string;
    attachments?: Array<{
      filename: string;
      path: string;
      contentType?: string;
    }>;
  }) => {
    // if (ENV.NODE_ENV === "development") {
    //   return;
    // }
    try {
      await EmailService.sendDynamicMail({
        to,
        subject,
        template,
        context,
        from,
        cc,
        bcc,
        replyTo,
        attachments,
      });
    } catch (error) {
      console.error("SEND_DYNAMIC_EMAIL_ERROR", error);
    }
  },
);

emailEmitter.on(
  EmailEvents.SEND_STATIC_EMAIL,
  async ({
    to,
    subject,
    html,
    from,
    cc,
    bcc,
    replyTo,
    attachments,
  }: {
    to: string | string[];
    subject: string;
    html: string;
    from?: string;
    cc?: string | string[];
    bcc?: string | string[];
    replyTo?: string;
    attachments?: Array<{
      filename: string;
      path: string;
      contentType?: string;
    }>;
  }) => {
    if (ENV.NODE_ENV === "development") {
      return;
    }
    try {
      await EmailService.sendStaticMail({
        to,
        subject,
        html,
        from,
        cc,
        bcc,
        replyTo,
        attachments,
      });
    } catch (error) {
      console.error("SEND_STATIC_EMAIL_ERROR", error);
    }
  },
);

export default emailEmitter;
