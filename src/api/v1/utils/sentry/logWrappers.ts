import { logger } from "@sentry/node";

function formatLogArgs(args) {
  return args
    .map((arg) => {
      if (typeof arg === "object") {
        try {
          return JSON.stringify(arg, null, 2); // Pretty JSON
        } catch (e) {
          return "[Unserializable Object]";
        }
      }
      return String(arg);
    })
    .join(" ");
}

const originalConsole = {
  log: console.log,
  info: console.info,
  warn: console.warn,
  error: console.error,
  debug: console.debug,
};

console.log = (...args) => {
  const message = formatLogArgs(args);
  logger.info(logger.fmt`${message}`);
  originalConsole.log.apply(console, args);
};

console.info = (...args) => {
  const message = formatLogArgs(args);
  logger.info(logger.fmt`${message}`);
  originalConsole.info.apply(console, args);
};

console.warn = (...args) => {
  const message = formatLogArgs(args);
  logger.warn(logger.fmt`${message}`);
  originalConsole.warn.apply(console, args);
};

console.error = (...args) => {
  const message = formatLogArgs(args);
  logger.error(logger.fmt`${message}`);
  originalConsole.error.apply(console, args);
};

console.debug = (...args) => {
  const message = formatLogArgs(args);
  logger.debug(logger.fmt`${message}`);
  originalConsole.debug.apply(console, args);
};
