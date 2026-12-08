import { Router } from "express";
const router = Router();

import swaggerJsDoc from "swagger-jsdoc";
import swaggerUi from "swagger-ui-express";
import basicAuth from "express-basic-auth";
import { swaggerJsDocConfig } from "./config";

const specs = swaggerJsDoc(swaggerJsDocConfig);

router.use(
  basicAuth({
    users: { admin: "Quickli@1234$" }, // <-- set your username and password here
    challenge: true,
  }),
);

import { ExpressIntegration } from "swagger-auto-generate";

export function setupSwaggerAutoGenerate(app: import("express").Express) {
  const swaggerIntegration = new ExpressIntegration({
    app,
    swaggerConfig: {
      outputFile: "src/docs/auto-swagger.json",
      inputFolders: [
        "src/app.ts",
        "src/api/v1/app/routes",
        "src/api/v1/app/controllers",
        "src/api/v1/app/services",
      ],
      swaggerInfo: {
        title: "Quickli API",
        version: "1.0.1",
        description: "Quickli's Official API documentation (auto-generated).",
      },
      watchMode: true,
      swaggerUi: {
        enabled: true,
        route: "/api-docs",
        options: {
          explorer: true,
          customSiteTitle: "Quickli API Documentation (Auto)",
        },
      },
    },
    autoSetup: true,
  });

  return swaggerIntegration;
}

router.use("/", swaggerUi.serve, swaggerUi.setup(specs));

export default router;
