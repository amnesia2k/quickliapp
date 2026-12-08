// src/api/v1/constants/env.constant.ts

import { z } from "zod";
import dotenv from "dotenv";
import logger from "../utils/logger/logger.util";

dotenv.config();

const envSchema = z.object({
  NODE_ENV: z
    .enum(["development", "production", "uat", "test"])
    .default("development"),
  DB_URI: z.url(),

  REDIS_DB_URI: z.url(),

  AWS_BUCKET_NAME: z.string(),
  AWS_SECRET_ACCESS_KEY: z.string(),
  AWS_ACCESS_KEY_ID: z.string(),
  AWS_REGION: z.string(),

  ACCESS_TOKEN_SEC: z.string(),
  REFRESH_TOKEN_SEC: z.string(),
  VERIFICATION_TOKEN_SEC: z.string(),
  BCRYPT_SALT: z.string(),

  TERMII_API_KEY: z.string(),

  PAYSTACK_LIVE_SECRET_KEY: z.string().optional(),
  PAYSTACK_LIVE_PUBLIC_KEY: z.string().optional(),
  PAYSTACK_TEST_SECRET_KEY: z.string().optional(),
  PAYSTACT_TEST_PUBLIC_KEY: z.string().optional(),

  MAIL_HOST: z.string().optional(),
  MAIL_USERNAME: z.string().optional(),
  MAIL_PORT: z.string().optional(),
  MAIL_PASSWORD: z.string().optional(),

  CLOUDINARY_CLOUD_NAME: z.string().optional(),
  CLOUDINARY_API_KEY: z.string().optional(),
  CLOUDINARY_API_SECRET: z.string().optional(),

  ADMIN_SECRET: z.string().optional(),

  GOOGLE_MAPS_API_KEY: z.string().optional(),

  TWILIO_ACCOUNT_SID: z.string().optional(),
  TWILIO_AUTH_TOKEN: z.string().optional(),
  TWILIO_PHONE_NUMBER: z.string().optional(),

  FIREBASE_DEV_SERVICE_ACCOUNT: z.string().optional(),
  FIREBASE_DEV_DB_URL: z.string().optional(),
  FIREBASE_PROD_SERVICE_ACCOUNT: z.string().optional(),
  FIREBASE_PROD_DB_URL: z.string().optional(),

  DIGIT_SANDBOX_API_KEY: z.string().optional(),
  DIGIT_PROD_API_KEY: z.string().optional(),

  DRIVER_SEARCH_RADIUS: z
    .string()
    .optional()
    .transform((val) => (val ? parseFloat(val) : undefined)),

  WHITELISTED_ORIGINS: z.string().optional(),

  BUSINESS_DASHBOARD_URL: z.string().optional(),
  STAFF_DASHBOARD_URL: z.string().optional(),

  DOJAH_WIDGET_ID: z.string().optional(),

  WHATSAPP_ACCESS_TOKEN: z.string().optional(),
  WHATSAPP_PHONE_ID: z.string().optional(),
});

// 2. Inferred TypeScript type from the schema
export type IENV = z.infer<typeof envSchema>;

// 3. Validate and export the parsed ENV
const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  logger.error(
    "❌ Invalid environment variables:",
    parsed.error.flatten().fieldErrors,
  );
  process.exit(1);
}
const ENV: IENV = parsed.data;

export default ENV;
