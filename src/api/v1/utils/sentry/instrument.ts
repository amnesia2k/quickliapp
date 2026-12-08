// Import with `import * as Sentry from "@sentry/node"` if you are using ESM
import Sentry, { logger } from "@sentry/node";
import { nodeProfilingIntegration } from "@sentry/profiling-node";

Sentry.init({
  dsn: "https://0fbd68b0c26d3868b810e3606f9d2b2f@o4510488536023040.ingest.us.sentry.io/4510490065895425",

  integrations: [
    // Add our Profiling integration
    nodeProfilingIntegration(),
  ],

  // Setting this option to true will send default PII data to Sentry.
  // For example, automatic IP address collection on events
  sendDefaultPii: true,
  environment: process.env.NODE_ENV ?? "development",

  // Add Tracing by setting tracesSampleRate
  // We recommend adjusting this value in production
  tracesSampleRate: process.env.NODE_ENV === "production" ? 0.1 : 1.0,

  // Set sampling rate for profiling
  // This is relative to tracesSampleRate
  profilesSampleRate: process.env.NODE_ENV === "production" ? 0.1 : 1.0,
  profileLifecycle: "trace",

  _experiments: { enableLogs: true },
});

// Wrap console.logAdd commentMore actions
import "./logWrappers";
