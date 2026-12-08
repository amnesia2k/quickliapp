// src/metrics.js
import client from "prom-client";

const PREFIX = "quickliapp_";

// Custom registry for your app
const register = new client.Registry();
register.setDefaultLabels({ app: `quickliapp-api` });

// Collect default metrics (CPU, memory, etc.)
client.collectDefaultMetrics({ prefix: PREFIX, register });

// Custom metrics
const httpRequestCounter = new client.Counter({
  name: `${PREFIX}http_requests_total`,
  help: "Total number of HTTP requests",
  labelNames: ["method", "route", "status_code"],
});

const httpRequestDuration = new client.Histogram({
  name: `${PREFIX}http_request_duration_seconds`,
  help: "Duration of HTTP requests in seconds",
  labelNames: ["method", "route", "status_code"],
  buckets: [0.1, 0.3, 0.5, 1, 2, 5],
});

register.registerMetric(httpRequestCounter);
register.registerMetric(httpRequestDuration);

// Middleware to track request metrics
export const recordRequestMetrics = (req, res, next) => {
  const end = httpRequestDuration.startTimer();
  res.on("finish", () => {
    httpRequestCounter.labels(req.method, req.path, res.statusCode).inc();
    end({ method: req.method, route: req.path, status_code: res.statusCode });
  });
  next();
};

// Export registry for the /metrics endpoint
export { register };
