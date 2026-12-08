import cron, { ScheduledTask } from "node-cron";
import SettingsService from "../../services/settings/settings.service";
import { formatPhoneNumber, getTimestamp, isExistsNotFalsy } from "../../utils";
import orderPayoutsEmitter, {
  OrderPayoutsEvents,
} from "../../events/order/order.payouts.events";
import { isDev, isProd, isUat } from "../../constants";
import logger from "../../utils/logger/logger.util";
import fs from "fs";
import path from "path";
import cronEmitter, { CronEvents } from "../../events/crons/crons.events";
import TermiService from "../../services/termii/termii.service";
import emailEmitter, { EmailEvents } from "../../events/email/email.event";
import OtpService from "../../services/otp/otp.service";
import csv from "csvtojson";
import cacheManager from "../../services/cache/cache.manager";

class CronsServiceImpl {
  private cronTasks: ScheduledTask[] = [];

  constructor() {
    cronEmitter.on(
      CronEvents.PROCESS_CSV_FILES,
      this.processCsvFiles.bind(this),
    );
  }

  PM_ID = isProd ? "3" : isDev ? "0" : isUat ? "2" : "";
  async registerCrons() {
    if (
      isExistsNotFalsy(process.env.pm_id) &&
      process.env.pm_id !== this.PM_ID
    ) {
      return;
    }

    logger.info("Setup registerCrons for pm_id", process.env.pm_id);

    await SettingsService.syncSettings();

    // orderPayoutsEmitter.emit(OrderPayoutsEvents.PROCESS_PAYOUTS);

    // Cron runs every hour from 7am to 10am WAT
    const payoutScheduler = cron.schedule(
      "*/30 * * * *", // process.env.NODE_ENV === "development" ? "*/20 * * * *" : "*/20 * * * *",
      () => {
        console.log("Processing Payouts Cron Job Triggered");
        orderPayoutsEmitter.emit(OrderPayoutsEvents.PROCESS_PAYOUTS);
      },
      {
        // scheduled: true,
        timezone: "Africa/Lagos",
      },
    );

    payoutScheduler.start();
    this.cronTasks.push(payoutScheduler);

    // if (!isExistsNotFalsy(process.env.pm_id) || process.env.pm_id === "0") {
    // cronEmitter.emit(CronEvents.PROCESS_CSV_FILES);
    // }
  }

  broadCastEmails() {}

  async processCsvFiles() {
    const lockKey = "csv:processing:lock";
    // Acquire 10-min lock (600s). NX = Only set if not exists.
    const acquired = await cacheManager.set(
      lockKey,
      "locked",
      "EX",
      60 * 10,
      "NX",
    );

    if (!acquired) {
      logger.info("CSV process already running. Skipping.");
      return;
    }

    logger.info("CSV Processing Started", getTimestamp());

    const basePath = path.join(process.cwd(), "public", "others");
    const customersPath = path.join(basePath, "customers.csv");
    const vendorsPath = path.join(basePath, "vendors.csv");
    const ridersPath = path.join(basePath, "riders.csv");

    try {
      if (fs.existsSync(customersPath)) {
        await this.processCustomers(customersPath);
      }

      // if (fs.existsSync(vendorsPath)) {
      //   await this.processVendors(vendorsPath);
      // }

      // if (fs.existsSync(ridersPath)) {
      //   await this.processRiders(ridersPath);
      // }

      logger.info("CSV Processing Completed");
      await OtpService.sendPhoneOtp({
        phone: "2348138185912",
        message: "QuickliApp CSV Processing Completed",
        code: "",
        channel: "sms",
      });
    } catch (error) {
      logger.error("Error processing CSV files", error);
    }
  }

  async processCustomers(filePath: string) {
    try {
      const jsonArray = await csv().fromFile(filePath);
      for (const row of jsonArray) {
        let phone = row["PHONE #"];
        phone = formatPhoneNumber(phone, false, true, "234");

        if (phone) {
          try {
            await OtpService.sendPhoneOtp({
              phone,
              message: `QUICKLI APP IS LIVE!
Order food & groceries from your favorite nearby restaurants, fast & reliable
Download now and enjoy seamless delivery in Lagos.
Get the app here: www.quickliapp.com/apps/quickliapp`,
              code: "",
              channel: "sms",
            });

            logger.info(`SMS sent to ${phone}`);
            await new Promise((resolve) => setTimeout(resolve, 800));
          } catch (e) {
            logger.error(`Failed to send SMS to ${phone}`, e);
          }
        }
      }
    } catch (e) {
      logger.error("Error processing customers CSV", e);
    }
  }

  formatName(name: string) {
    const d = name
      .toLowerCase()
      .trim()
      .replace(/\b(mr|mrs)\b/g, "")
      .trim()
      .split(" ")[0];

    return d.charAt(0).toUpperCase() + d.slice(1);
  }

  async processVendors(filePath: string) {
    try {
      const jsonArray = await csv().fromFile(filePath);

      for (const row of jsonArray) {
        const email = row["Email address"];

        const _name = row["Contact Person Name"]
          ? this.formatName(row["Contact Person Name"])
          : row["Contact Person Name"];
        const name = row["Name of Organization"] || _name || "Partner";

        if (email && email.includes("@")) {
          emailEmitter.emit(EmailEvents.SEND_DYNAMIC_EMAIL, {
            to: email,
            subject: "Quickli App Is Live!",
            template: "vendors_email",
            context: {
              name: name,
            },
          });
          logger.info(`Emitted vendor email to ${email}`);
          await new Promise((resolve) => setTimeout(resolve, 800));
        }
      }
    } catch (e) {
      logger.error("Error processing vendors CSV", e);
    }
  }

  async processRiders(filePath: string) {
    try {
      const jsonArray = await csv().fromFile(filePath);
      for (const row of jsonArray) {
        const email = row["email"];

        if (email && email.includes("@")) {
          emailEmitter.emit(EmailEvents.SEND_DYNAMIC_EMAIL, {
            to: email,
            subject: "Quickli App Is Live!",
            template: "rider_email",
          });
          logger.info(`Emitted rider email to ${email}`);
          await new Promise((resolve) => setTimeout(resolve, 800));
        }
      }
    } catch (e) {
      logger.error("Error processing riders CSV", e);
    }
  }

  dispose() {
    this.cronTasks.forEach((task) => task.stop());
    logger.info("CronsService disposed. All tasks stopped.");
  }
}

const CronsService = new CronsServiceImpl();
export default CronsService;
