import { ObjectId } from "mongoose";
import { DEFAULT_SETTINGS } from "./settings.defaults";
import Settings, { ISettings } from "../../models/Settings.model";
import {
  CustomError,
  deepMergeMissingFields,
  flatten,
  sanitizeForm,
} from "../../utils";
import { redisClient } from "@/db/redis";
import logger from "../../utils/logger/logger.util";

class SettingsServiceImpl {
  async ensureInitialized() {
    let settings = await Settings.findOne();
    if (!settings) {
      settings = await Settings.create(DEFAULT_SETTINGS);
    }
    return settings;
  }

  async getSettings() {
    const settings = await this.ensureInitialized();
    return settings.toObject();
  }

  async getSettingsCached(): Promise<ISettings> {
    const cachedSettings = await redisClient.get("app:settings");
    if (cachedSettings) {
      return JSON.parse(cachedSettings) as ISettings;
    }

    const settings = await this.getSettings();

    await redisClient.set(
      "app:settings",
      JSON.stringify(settings),
      "EX",
      60 * 2,
    );
    return settings;
  }

  async getGeneralSettings() {
    const settings = await this.ensureInitialized();
    return settings.general;
  }

  async getPromotionSettings() {
    const settings = await this.ensureInitialized();
    return settings.promotionConfig?.default;
  }

  async updateSettings(payload: any, userId?: string | ObjectId) {
    await this.ensureInitialized();

    const sanitizedPayload = sanitizeForm(payload);
    const setPayload = flatten(sanitizedPayload);
    setPayload["meta.updatedAt"] = new Date();
    if (userId) setPayload["meta.updatedBy"] = userId;

    await Settings.updateOne({}, { $set: setPayload });

    const updated = await Settings.findOne().lean();
    return updated as unknown as ISettings;
  }

  async updateGeneralSettings(payload: any, userId?: string | ObjectId) {
    await this.ensureInitialized();

    if (!payload.general || typeof payload.general !== "object") {
      throw new CustomError("Invalid general settings payload", 400);
    }

    const sanitizedPayload = sanitizeForm({ general: payload.general });
    const setPayload = flatten(sanitizedPayload);

    setPayload["meta.updatedAt"] = new Date();
    if (userId) setPayload["meta.updatedBy"] = userId;

    await Settings.updateOne({}, { $set: setPayload });

    const updated = await Settings.findOne().lean();
    return updated?.general;
  }

  async updatePromotionSettings(payload: any, userId?: string | ObjectId) {
    await this.ensureInitialized();

    if (!payload || typeof payload !== "object" || Array.isArray(payload)) {
      throw new CustomError("Invalid promotion settings payload", 400);
    }

    const sanitizedPayload = sanitizeForm({
      promotionConfig: { default: payload },
    });
    const setPayload = flatten(sanitizedPayload);

    setPayload["meta.updatedAt"] = new Date();
    if (userId) setPayload["meta.updatedBy"] = userId;

    await Settings.updateOne({}, { $set: setPayload });

    const updated = await Settings.findOne().lean();
    return updated?.promotionConfig?.default;
  }

  async deleteAllSettings() {
    await Settings.deleteMany({});
    return true;
  }

  async syncSettings() {
    logger.info("Syncing settings...");
    const settings = await Settings.findOne();
    if (!settings) {
      await Settings.create(DEFAULT_SETTINGS);
      return;
    }

    // logger.info("settings", settings.toObject());
    // Only merge if there are missing fields
    const missing = deepMergeMissingFields(
      settings.toObject(),
      DEFAULT_SETTINGS,
    );
    const foundMissing = Object.keys(missing).length > 0;
    if (foundMissing)
      logger.info("found some missing settings config", missing);
    if (foundMissing) {
      const setPayload = flatten(missing);
      logger.info({ setPayload });
      setPayload["meta.updatedAt"] = new Date();
      await Settings.updateOne({}, { $set: setPayload });
      // settings.set(missing);
      // await settings.save();
    }
    logger.info("Settings synced");
  }
}

const SettingsService = new SettingsServiceImpl();
export default SettingsService;
