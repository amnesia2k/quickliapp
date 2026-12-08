import compression from "compression";
import { Request, Response } from "express";
import cors from "cors";
import express from "express";
import helmet from "helmet";
import morgan from "morgan";
import path from "path";
import "reflect-metadata";
import favicon from "serve-favicon";

import v1Router from "@/api/v1/app/routes";
import docs, { setupSwaggerAutoGenerate } from "@/docs/index";

import { globalErrorhandler } from "@/api/v1/app/middlewares/globalErrorHandler";
import respond from "@/api/v1/utils/respond";
import { register } from "prom-client";
import { recordRequestMetrics } from "./metrics";
import SocketServer from "./api/v1/app/sockets";
import Sentry from "@sentry/node";
import { isLocal } from "./api/v1/constants";
import logger from "./api/v1/utils/logger/logger.util";
import { getUserIpAddress } from "./api/v1/utils";
// import SocketServer from "./api/v1/app/sockets";

const app = express();

if (isLocal) {
  // at local usee this settings.. in prod... use true.. so ips get detected properly
  app.set("trust proxy", 1);
} else {
  app.set("trust proxy", true);
}

// initialize middleware
app.use(helmet()); // for security
app.use(cors());

// if (process.env.NODE_ENV == NODE_ENV.dev)
app.use(morgan("dev")); // useful in development

app.use(favicon(path.resolve(__dirname, "../public/images", "favicon.ico")));

app.use(express.json());
app.use(express.urlencoded({ extended: false }));
app.use(compression());

app.use(recordRequestMetrics);
app.get("/health", (req, res) => res.send({ status: "ok" }));

// Expose metrics for Prometheus
app.get("/metrics", async (req, res) => {
  res.setHeader("Content-Type", register.contentType);
  res.end(await register.metrics());
});

app.get("/debug-sentry", (_, __) => {
  throw new Error("Error from Sentry Debug Route");
});

app.use("/docs", docs);
app.get("/", (req, res) => {
  res.send(`Welcome to Quickli api @ ${process?.env?.NODE_ENV} Environment`);
});

if (isLocal)
  app.use((req, res, next) => {
    const ipAddress = getUserIpAddress(req);
    logger.info(`IP Address: ${ipAddress}`);
    logger.info("Request Body:", req.body);
    next();
  });

// routes
app.use("/v1", SocketServer.handler, v1Router);
// app.use("/v2", SocketServer.handler, v2Router);

app.use((_req: Request, res: Response) => {
  respond(res, 404, "Not Found");
});

Sentry.setupExpressErrorHandler(app);
app.use(globalErrorhandler);

export default app;
