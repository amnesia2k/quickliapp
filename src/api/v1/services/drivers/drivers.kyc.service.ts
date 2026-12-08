import { writeFileSync } from "node:fs";
import { DIGIT_WORKFLOW_ID } from "../../constants/kyc.constant";
import Driver from "../../models/Driver.model";
import DiditService from "../didit/didit.service";
import { DiditWebhookBody, DiditWebhookStatusEnum } from "../didit/didit.types";
import DriverService from "./drivers.service";
import DojahService from "../dojah/dojah.service";
import { extractNames, sanitizeForm } from "../../utils";
import {
  DojahWebhookPayload,
  DojahWebhookStatusEnum,
} from "../dojah/dojah.types";

class DriversKycServiceImpl {
  kycProvider = "dojah";

  async startKyc(userId) {
    const user = (await Driver.findById(userId))!;
    let verificationUrl = "";
    const kycProvider = this.kycProvider;

    if (kycProvider === "didit") {
      if (user?.sessionId) {
        verificationUrl = DiditService.getUrlFromToken(user.sessionToken);
      } else {
        const session = await DiditService.createSession({
          workflow_id: DIGIT_WORKFLOW_ID,
          callback: DiditService.redirectUrl,
          callback_method: "both",
          vendor_data: user._id.toString(),
          expected_details: {
            country: "NGA",
          },
        });

        // console.log({ session });
        await user.updateOne({
          sessionId: session.session_id,
          sessionToken: session.session_token,
          kycProvider: "didit",
        });

        verificationUrl = DiditService.getUrlFromToken(session.session_token);
      }
    } else if (kycProvider === "dojah") {
      const {
        firstName: first_name,
        lastName: last_name,
        middleName: middle_name,
      } = extractNames(user.fullname);
      verificationUrl = await DojahService.getUrlFromData({
        metadata: {
          userId: user._id.toString(),
        },
        referenceId: user._id.toString(),
        user_data: {
          // dob,
          email: user.email,
          first_name,
          last_name,
          middle_name,
        },
      });

      const update: any = {
        kycProvider: "dojah",
      };

      if (user.kycStatus === "unverified") {
        update.kycStatus = "requested";
      }
      await user.updateOne(update);
    }

    return {
      url: verificationUrl,
      kycProvider,
    };
  }

  async kycWebhook(data: DiditWebhookBody) {
    console.log(data);
    // writeFileSync(
    //   `digit-${Math.random() * 91912}.json`,
    //   JSON.stringify(data),
    //   "utf-8",
    // );

    const { vendor_data, status, session_id, decision } = data;
    const driver = await DriverService.getById(vendor_data);

    if (!driver) {
      console.log("DRIVER NOT FOUND! to handle this kyc");
      return data;
    }
    switch (status) {
      case DiditWebhookStatusEnum.inProgress:
        await driver.updateOne({
          kycStatus: "requested",
        });
        break;
      case DiditWebhookStatusEnum.Approved:
        await driver.updateOne({
          kycStatus: "verified",
          documentsUploaded: true,
          selfieUploaded: true,
        });
        break;
      case DiditWebhookStatusEnum.Declined:
        await driver.updateOne({
          kycStatus: "rejected",
        });
        break;
      case DiditWebhookStatusEnum.inReview:
        await driver.updateOne({
          kycStatus: "review",
        });
        break;
      default:
        console.log("UNHandled Status", status);
    }

    return data;
  }

  async kycWebhookDojah(data: DojahWebhookPayload) {
    console.log(data);
    // writeFileSync(
    //   `digit-${Math.random() * 91912}.json`,
    //   JSON.stringify(data),
    //   "utf-8",
    // );

    const {
      verification_status,
      verification_url,
      selfie_url,
      reference_id,
      id_url,
    } = data;
    const driver = await DriverService.getById(reference_id!);

    if (!driver) {
      console.log("DRIVER NOT FOUND! to handle this kyc");
      return data;
    }
    switch (verification_status) {
      case DojahWebhookStatusEnum.Completed:
        await driver.updateOne({
          kycStatus: "verified",
          documentsUploaded: true,
          selfieUploaded: true,
          profilePicture: selfie_url,
          "identityVerification.governmentIdUrl": id_url,
          "identityVerification.kycDataPageURl": verification_url,
        });
        break;
      case DojahWebhookStatusEnum.Failed:
        await driver.updateOne(
          sanitizeForm({
            kycStatus: "rejected",
            documentsUploaded: true,
            selfieUploaded: true,
            profilePicture: selfie_url,
            "identityVerification.governmentIdUrl": id_url,
            "identityVerification.kycDataPageURl": verification_url,
          }),
        );
        break;
      case DojahWebhookStatusEnum.Pending:
        await driver.updateOne({
          kycStatus: "review",
          documentsUploaded: true,
          selfieUploaded: true,
          profilePicture: selfie_url,
          "identityVerification.governmentIdUrl": id_url,
          "identityVerification.kycDataPageURl": verification_url,
        });
        break;
      default:
        console.log("UNHandled Status DOJAH", verification_status);
    }

    return data;
  }
}

const DriversKycService = new DriversKycServiceImpl();
export default DriversKycService;

// {
//   created_at: 1765868819,
//   session_id: '222e56f1-7ea1-40dc-a807-2097c5628788',
//   status: 'Expired',
//   timestamp: 1766473620,
//   vendor_data: '694104caa71322cd53e326be',
//   webhook_type: 'status.updated',
//   workflow_id: '0329e1d9-1a80-4c83-a295-1352374cae05'
// }
