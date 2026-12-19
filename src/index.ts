import dotenv from "dotenv";
dotenv.config();

// mock test
import http from "http";
import app from "@/app";
import SocketServer from "./api/v1/app/sockets";
import "@/api/v1/utils/sentry/instrument";
import Sentry from "@sentry/node";
import CronsService from "./api/v1/app/crons";
import initialize from "@/db";

Sentry.startSpan(
  {
    name: "Server Init",
  },
  async () => {
    // init dbs
    await initialize();

    const playgroundEnabled = process.argv.includes("--enable-playground");
    if (playgroundEnabled) {
      (async () => {
        const playground = (await import("@/api/v1/playground/index")).default;
        playground();
      })();

      return;
    }

    await CronsService.registerCrons();

    // import { setupSwaggerAutoGenerate } from "./docs";
    // import SocketServer from "./api/v1/app/sockets";

    // const swaggerIntegration = setupSwaggerAutoGenerate(app);
    const server = http.createServer(app);
    const socket = SocketServer.getInstance(server);

    const port = process.env.PORT || 5000;

    server.listen(port, async () => {
      // await swaggerIntegration.setup();

      console.log(
        "\x1b[32m%s\x1b[0m",
        `Quickli's API is Connected on port ${port}`,
      );
    });
    // })();
  },
);

const dispose = () => {
  CronsService.dispose();
  SocketServer.dispose();
};

process.on("SIGINT", () => {
  console.log("\x1b[33m%s\x1b[0m", "Gracefully shutting down...");
  dispose();
  process.exit(0);
});

process.on("SIGTERM", () => {
  console.log("\x1b[33m%s\x1b[0m", "Gracefully shutting down...");
  dispose();
  process.exit(0);
});
