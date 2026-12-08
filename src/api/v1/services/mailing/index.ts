import nodemailer from "nodemailer";
import hbs from "nodemailer-express-handlebars";
import { CustomError } from "@/api/v1/utils";
import { handlebarOptions } from "@/api/v1/constants/mail.constants";

const FROM_EMAIL_ADDRESS = '"Quickli App" <no-reply@quickliapp.com>';
//  "no-reply@quickliapp.com";

// initialize nodemailer transport
export const mailer = nodemailer.createTransport({
  host: process.env.MAIL_HOST,
  port: Number(process.env.MAIL_PORT),
  secure: true,
  pool: true,
  auth: {
    user: process.env.MAIL_USERNAME,
    pass: process.env.MAIL_PASSWORD,
  },
});

mailer.use("compile", hbs(handlebarOptions));

// sendEmailDynamic: async (email, subject, text, html) => {
//   try {
//     let transporter = nodemailer.createTransport({
//       pool: true,
//       host: process.env.EMAIL_HOST,
//       port: process.env.EMAIL_PORT,
//       secure: true, // use TLS
//       auth: {
//         user: process.env.EMAIL_USER,
//         pass: process.env.EMAIL_PASS,
//       },
//     });
//     const email_response = await transporter.sendMail({
//       from: process.env.EMAIL_ADDRESS,
//       to: email,
//       subject: subject,
//       html: html,
//     });
//     // console.log({ email_response });
//   } catch (e) {
//     console.log(e);
//   }
// },

export interface DynamicMailOptions {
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
}
class EmailService {
  /**
   * Send a dynamic email using a handlebars template.
   * @param {SendDynamicMailOptions} options - The email options.
   * @returns {Promise<any>}
   */
  static sendDynamicMail = async ({
    to,
    subject,
    template,
    context = {},
    from = FROM_EMAIL_ADDRESS,
    cc,
    bcc,
    replyTo,
    attachments,
  }: DynamicMailOptions): Promise<any> => {
    try {
      const mailOptions: any = {
        to,
        subject,
        template,
        context,
      };

      if (from) mailOptions.from = from;
      if (cc) mailOptions.cc = cc;
      if (bcc) mailOptions.bcc = bcc;
      if (replyTo) mailOptions.replyTo = replyTo;
      if (attachments) mailOptions.attachments = attachments;

      const result = await mailer.sendMail(mailOptions);
      return result;
    } catch (e) {
      console.log("Failed to send dynamic email", e);
      // throw new CustomError("Failed to send dynamic email", 500);
    }
  };

  static sendStaticMail = async (mail) => {
    try {
      const result = await mailer.sendMail(mail);
      return result;
    } catch (e) {
      console.log(e);
      throw new CustomError("something went wrong", 500);
    }
  };
}

export default EmailService;
