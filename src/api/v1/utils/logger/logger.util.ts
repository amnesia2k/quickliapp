import { createLogger, format, transports } from "winston";
import ENV from "../../constants/env.constant";
import Sentry, { logger as sentryLogger } from "@sentry/node";
import "winston-mongodb";

interface TransformableInfo {
  level: string;
  message: unknown; // Change to `unknown` instead of `string`
  [key: string | symbol]: unknown;
}

function formatArgs(info: any) {
  const splat = info[Symbol.for("splat")] || [];
  const messageParts = [info.message, ...splat].map((part) => {
    if (typeof part === "string") return part;
    try {
      return JSON.stringify(part, null, 2); // Pretty-print objects
    } catch {
      return String(part);
    }
  });
  info.message = messageParts.join(" ");
  return info;
}

const sentryLogFormat = format((info) => {
  try {
    const message = `[${info.level}] ${info.label || ""} ${info.timestamp || ""} ${info.message}`;

    try {
      // Map winston log levels to sentryLogger methods
      switch (info.level) {
        case "error":
          sentryLogger.error(message);
          break;
        case "warn":
          sentryLogger.warn(message);
          break;
        case "info":
          sentryLogger.info(message);
          break;
        case "debug":
          sentryLogger.debug(message);
          break;
        default:
          sentryLogger.info(message);
          break;
      }
    } catch (e) {
      console.log("Sentry Middleware", e);
    }
  } catch (e) {
    // fail silently
  }
  return info;
});

const logConfiguration = {
  transports: [
    new transports.Console(),
    ...(ENV?.DB_URI
      ? [
          new transports.MongoDB({
            level: "error",
            db: ENV.DB_URI,
            options: {},
            // A collection to save json formatted logs
            collection: "logs",
            format: format.combine(
              format.timestamp(),
              // Convert logs to a json format
              format.json(),
            ),
          }),
        ]
      : []),
  ],
  format: format.combine(
    format.label({
      label: `Label🏷️`,
    }),
    format.timestamp({
      format: "MMM-DD-YYYY HH:mm:ss",
    }),
    format(formatArgs)(),
    sentryLogFormat(),
    format.printf(
      (info: TransformableInfo) =>
        `${info.level}: ${info.label}: ${info.timestamp}: ${String(info.message)}`, // Ensure message is treated as a string
    ),
  ),
};

export const logger = createLogger(logConfiguration);
export default logger;
