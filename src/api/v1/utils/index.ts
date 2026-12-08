import { ObjectId } from "bson";
import path from "path";
import { v4 as uuidv4 } from "uuid";
import { randomBytes } from "crypto";
import { redisClient } from "@/db/redis";
import logger from "./logger/logger.util";
import { Request } from "express";

export const generateOTP = () => {
  if (process.env.NODE_ENV === "development") {
    return 123456;
  }
  return Math.floor(100000 + Math.random() * 900000);
};

export class CustomError extends Error {
  /**
   *
   * @param message - An Error Message
   * @param statusCode - Then Error's Status Code!
   * @param error - Errors
   */
  constructor(
    public message: string,
    public statusCode: number,
    public error: { [key: string]: any } | any = {},
  ) {
    super();
  }
}

export const sanitizeForm = <T = any>(data: object) => {
  const santizedData = {};
  for (const key of Object.keys(data)) {
    if (
      data[key] ||
      typeof data[key] === "boolean" ||
      typeof data[key] === "number"
    )
      santizedData[key] = data[key];
  }
  return santizedData as T;
};

export const jsonify = (
  object: { [key: string]: any },
  func,
): { [key: string]: any } => {
  object.toJSON = func;
  return object;
};

export const getTimestamp = () => new Date().toISOString();

// export const getDocs = (
//   query: FirebaseFirestore.QuerySnapshot<FirebaseFirestore.DocumentData>,
// ) => query.docs.map((doc) => doc.data());

export const getID = () => new ObjectId().toString();

export const getInitialName = (string: string) =>
  string?.split(" ")[0] || string;

/**
 * Extracts a first name from fullname or falls back to email/username.
 * Used primarily for email personalization contexts.
 *
 * @param fullname - The user's full name (e.g., "John Doe")
 * @param emailOrUsername - Optional email or username to use as fallback
 * @param defaultName - Optional default name if both fullname and email are unavailable (defaults to "there")
 * @returns The first name, email prefix, or default name
 *
 * @example
 * getFirstNameForEmail("John Doe", "john@example.com") // "John"
 * getFirstNameForEmail(null, "jane@example.com") // "jane"
 * getFirstNameForEmail(null, null) // "there"
 * getFirstNameForEmail("", "user@example.com", "friend") // "user"
 */
export const getFirstNameForEmail = (
  fullname?: string | null,
  emailOrUsername?: string | null,
  defaultName: string = "there",
): string => {
  // Try to extract first name from fullname
  if (fullname) {
    const firstName = fullname.trim().split(" ")[0];
    if (firstName) return firstName;
  }

  // Fallback to email/username prefix
  if (emailOrUsername) {
    const emailPrefix = emailOrUsername.split("@")[0];
    if (emailPrefix) return emailPrefix;
  }

  // Final fallback
  return defaultName;
};

// export const getMessageNoficationTitle = (user: any, message: IMessage) =>
//   `${getInitialName(user.fullname)} sent you a ${
//     message.message_type === "text"
//       ? "message"
//       : message.message_type === "voice"
//         ? "voice note"
//         : message.message_type === "image"
//           ? "image"
//           : "message"
//   }`;

export function isWithinTime(time1: string, time2: string, mins = 1): boolean {
  const date1: Date = new Date(time1);
  const date2: Date = new Date(time2);

  // Calculate the difference in milliseconds
  const diffMs: number = Math.abs(date1.getTime() - date2.getTime());

  // Convert milliseconds to minutes
  const diffMins: number = diffMs / (1000 * 60);

  // Check if the difference is within 1 minute
  return diffMins <= mins;
}

export const getReference = () => {
  const reference = uuidv4();
  return reference;
};

export function resolvePublicTemplateDir(...dir: string[]) {
  return path.resolve(__dirname, "../../../../", "public", "templates", ...dir);
}

export const isExistsNotFalsy = (val: any) => val !== undefined && val !== null;

export const roundToDecimal = (
  value: number | string | undefined | null,
  decimals = 1,
) => {
  const num = Number(value);
  if (!Number.isFinite(num)) return 0;

  return Number(num.toFixed(decimals));
};

export function formatPhoneNumber(
  number: string,
  usePlusSign: boolean,
  usePrefix: boolean,
  prefix: string = "+234",
) {
  // List of known country prefixes (more can be added as needed)
  const knownPrefixes = ["234", "1"];

  // First, remove all plus signs
  number = number.replace(/^\+/, "");
  prefix = prefix.replace(/\+/g, "");

  // Detect if the number starts with any known prefix
  let detectedPrefix = "";
  for (const knownPrefix of knownPrefixes) {
    if (number.startsWith(knownPrefix)) {
      detectedPrefix = knownPrefix;
      number = number.slice(knownPrefix.length);
      break;
    }
  }

  // If no detected prefix, use original logic
  if (!detectedPrefix) {
    // First check if number starts with prefix followed by 0
    if (number.startsWith(prefix + "0")) {
      number = number.slice(prefix.length + 1);
    }
    // Then check if number starts with just prefix
    else if (number.startsWith(prefix)) {
      number = number.slice(prefix.length);
    }
    // Finally check if number starts with just 0
    else if (number.startsWith("0")) {
      number = number.slice(1);
    }
  } else {
    // Remove leading 0 after detected prefix
    if (number.startsWith("0")) {
      number = number.slice(1);
    }
  }

  const finalPrefix = detectedPrefix || prefix;

  if (usePlusSign) {
    return `+${finalPrefix}${number}`;
  } else if (usePrefix) {
    return `${finalPrefix}${number}`;
  }

  return `0${number}`;
}

export function extractNames(name?: string) {
  if (!name || typeof name !== "string") {
    return {
      firstName: null,
      lastName: null,
      middleName: null,
    };
  }

  const parts = name.trim().split(/\s+/);

  let firstName: string | null = null;
  let lastName: string | null = null;
  let middleName: string | null = null;

  if (parts.length === 1) {
    firstName = parts[0];
  } else if (parts.length === 2) {
    [firstName, lastName] = parts;
  } else if (parts.length > 2) {
    firstName = parts[0];
    lastName = parts[parts.length - 1];
    middleName = parts.slice(1, -1).join(" ") || null;
  }

  return {
    firstName,
    lastName,
    middleName,
  };
}

// Fast, minimal, shallow array/object equality (not deep)
const arraysEqual = (a: any[], b: any[]): boolean => {
  if (a === b) return true;
  if (!Array.isArray(a) || !Array.isArray(b) || a.length !== b.length)
    return false;
  return a.every((v, i) => {
    const ov = b[i];
    if (v === ov) return true;
    if (v && ov && typeof v === "object" && typeof ov === "object") {
      const vKeys = Object.keys(v);
      if (vKeys.length !== Object.keys(ov).length) return false;
      return vKeys.every((k) => v[k] === ov[k]);
    }
    return false;
  });
};

/**
 * Deeply merges fields from config into existing, only setting missing/undefined/null properties.
 * If array properties differ in content, updates the array as a whole.
 */
export const deepMergeMissingFields = (existing: any, config: any): any => {
  const updates: any = {};

  for (const [key, value] of Object.entries(config)) {
    const current = existing[key];

    // Handle nested objects
    if (value && typeof value === "object" && !Array.isArray(value)) {
      const nested = deepMergeMissingFields(current || {}, value);
      if (Object.keys(nested).length > 0) {
        updates[key] = nested;
      }
    }
    // Handle arrays: recursively merge array of objects by updating only missing fields, add missing primitives
    else if (Array.isArray(value)) {
      if (!Array.isArray(current)) {
        // No current array, just add
        updates[key] = value;
      } else if (
        value.length > 0 &&
        typeof value[0] === "object" &&
        value[0] !== null
      ) {
        // Array of objects - try to merge each object based on index (or unique key if present)
        const mergedArray = current.map((currObj, idx) => {
          const configObj = value[idx];
          if (configObj && typeof configObj === "object") {
            // Recursively find missing fields for the object
            const mergedUpdates = deepMergeMissingFields(currObj, configObj);
            if (Object.keys(mergedUpdates).length === 0) return currObj;

            // Apply updates deeply to currObj to avoid loss of non-missing fields
            const applyUpdates = (target: any, delta: any): any => {
              const res = { ...target };
              for (const [k, v] of Object.entries(delta)) {
                if (
                  v &&
                  typeof v === "object" &&
                  !Array.isArray(v) &&
                  target[k] &&
                  typeof target[k] === "object"
                ) {
                  res[k] = applyUpdates(target[k], v);
                } else {
                  res[k] = v;
                }
              }
              return res;
            };

            return applyUpdates(currObj, mergedUpdates);
          }
          return currObj;
        });

        // Add any extra objects from config that aren't in current (by index)
        if (value.length > current.length) {
          for (let i = current.length; i < value.length; i++) {
            mergedArray.push(value[i]);
          }
        }

        // If mergedArray differs from current, update; else skip
        if (!arraysEqual(mergedArray, current)) {
          updates[key] = mergedArray;
        }
      } else {
        // Array of primitives - add missing
        const newArray = Array.from(new Set([...(current || []), ...value]));
        if (!Array.isArray(current) || newArray.length !== current.length) {
          updates[key] = newArray;
        }
      }
    }
    // Handle primitives & others: if missing/null/undefined, update
    else if (current === undefined) {
      updates[key] = value;
    }
  }

  return updates;
};

export const round = (value: number, dp = 2): number => {
  return Math.round(value * Math.pow(10, dp)) / Math.pow(10, dp);
};

export function toFixedTrunc(num: number, fixed: number = 2) {
  const re = new RegExp("^-?\\d+(?:.\\d{0," + (fixed || -1) + "})?");
  return Number(RegExp(re).exec(num?.toString())?.[0]);
}

export * from "./pdf.util";

function isPlainObject(val: any) {
  return (
    val &&
    typeof val === "object" &&
    !Array.isArray(val) &&
    !(val instanceof Date)
  );
}

// Turns nested objects into dot notation paths for $set
export function flatten(obj: any, prefix = ""): Record<string, any> {
  const out: Record<string, any> = {};
  if (!obj) return out;

  for (const [key, val] of Object.entries(obj)) {
    if (val === undefined) continue;
    const path = prefix ? `${prefix}.${key}` : key;

    if (isPlainObject(val)) {
      Object.assign(out, flatten(val, path));
    } else {
      out[path] = val;
    }
  }

  return out;
}

// export function generateReferralCode(length = 4, prefix = "QK"): string {
//   return (
//     prefix +
//     Math.random()
//       .toString(36)
//       .substring(2, 2 + length)
//   ).toLowerCase();
// }

export function generateReferralCode(length = 4, prefix = "QK"): string {
  const bytes = randomBytes(length);
  const chars = Array.from(bytes)
    .map((b) => (b % 36).toString(36))
    .join("");
  return (prefix + chars).toLowerCase();
}

export async function generateOrderIdExperimental(): Promise<string> {
  const today = new Date().toISOString().slice(0, 10);
  const key = `order_id:counter:${today}`;

  try {
    const counter = await redisClient.incr(key);

    // Only set the expiration the first time this key is created today
    if (counter === 1) {
      await redisClient.expire(key, 86400); // 24 hours
    }

    const timestamp = (Date.now() - 1700000000000)
      .toString(36)
      .slice(-5)
      .toUpperCase();
    const counterPart = (counter as number)
      .toString(36)
      .padStart(3, "0")
      .toUpperCase();
    const raw = `${timestamp}${counterPart}`;

    return `${raw.slice(0, 4)}-${raw.slice(4, 8)}`;
  } catch {
    logger.error("Failed to generate order ID using redis, using fallback");
    const timestamp = (Date.now() - 1700000000000)
      .toString(36)
      .slice(-5)
      .toUpperCase();
    const fallback = (randomBytes(2).readUInt16BE(0) % 46656)
      .toString(36)
      .padStart(3, "0")
      .toUpperCase();
    const raw = `${timestamp}${fallback}`;

    return `${raw.slice(0, 4)}-${raw.slice(4, 8)}`;
  }
}

export const getUserIpAddress = (req: Request): string => {
  return (
    (req.headers["cf-connecting-ip"] as string) ||
    (req.headers["x-forwarded-for"] as string)?.split(",")[0]?.trim() ||
    req.ip ||
    req.socket?.remoteAddress ||
    ""
  );
};
