import { Server as HttpServer, IncomingMessage } from "http";
import { Server, Socket } from "socket.io";
import { CustomError } from "../../utils";
import AuthService from "@/api/v1/services/auth/auth.service";
// import UserService from "../../services/users/users.service";
import { logger } from "../../utils/logger/logger.util";
import DriverService from "../../services/drivers/drivers.service";
// import { IMessage } from "../../models/Notification.model";
import NotificationService from "../../services/notifications/notifications.service";
import { catchAsync } from "../../utils/errors";
import { RequestHandler } from "express";
import UserService from "../../services/users/user.service";
import VendorService from "../../services/vendors/vendors.service";
import AdminService from "../../services/admin/admin.service";
import StaffService from "../../services/staff/staff.service";
import { createAdapter } from "@socket.io/redis-adapter";
import { redisClient, redisPub, redisSub, RedisSubChannels } from "@/db/redis";
import DriverLocationService from "../../services/drivers/drivers.location.service";
import { ILocation } from "../../models/User.model";
import { instrument } from "@socket.io/admin-ui";
import { hostname } from "os";
import { writeFile } from "fs/promises";
import ENV from "@/api/v1/constants/env.constant";

enum AccountTypes {
  user = "user",
  driver = "driver",
  admin = "admin",
  vendor = "vendor",
  staff = "staff",
}

class SocketServer {
  public static instance: SocketServer;
  io: Server;

  whitelist = ENV.WHITELISTED_ORIGINS?.split(",") || [
    "admin.socket.io",
    "localhost:5173",
    "localhost:3000",
    "localhost:5174",
  ];

  constructor(server: HttpServer) {
    this.io = this.setup(
      new Server(server, {
        cors: {
          origin: (origin, callback) => {
            if (!origin) return callback(null, true);

            const host = new URL(origin ?? "").host;
            if (
              host.includes("quickliapp.com") ||
              host.includes("vercel.app")
            ) {
              callback(null, true);
            } else if (this.whitelist.includes(host)) {
              callback(null, true);
            } else {
              // console.log({
              //   origin,
              //   host,
              //   d: this.whitelist.includes(host),
              //   whit: this.whitelist,
              // });

              // console.log("corsss");
              callback(new Error("Not Allowed By CORS"));
            }
          },
          //   origin: "*",
          credentials: true,
        },
      }),
    );
    logger.info("SocketServer: Sockets Live");
  }

  public static getInstance(server?: HttpServer): SocketServer {
    if (!SocketServer.instance) {
      if (!server) {
        throw new Error(
          "Server instance is required for the first initialization.",
        );
      }
      SocketServer.instance = new SocketServer(server);
    }
    return SocketServer.instance;
  }

  getUser = async (accountType: string, token: string) => {
    try {
      if (accountType === AccountTypes.user) {
        return await UserService.verifyOnlyAuthToken(token);
      } else if (accountType === AccountTypes.vendor) {
        return await VendorService.verifyOnlyAuthToken(token);
      } else if (accountType === AccountTypes.staff) {
        return await StaffService.verifyOnlyAuthToken(token);
      } else if (accountType === AccountTypes.driver) {
        return await DriverService.verifyOnlyAuthToken(token);
      } else if (accountType === AccountTypes.admin) {
        return await AdminService.verifyOnlyAuthToken(token);
      } else {
        // console.log("get user heere");
        throw new CustomError("Unauthorized", 401);
      }
    } catch (e) {
      // console.log(e);
      throw new CustomError("Unauthorized", 401);
    }
  };

  setup(io: Server) {
    instrument(io, {
      auth: {
        type: "basic",
        username: "johnkoder",
        password:
          "$2b$10$liN5257xHHYX/YuVtBCzJuiCVJ6N92q3POynVJ8z0YWKSCpB3pbXK",
      },
      namespaceName: "/admin",
      serverId: `${hostname()}#${process.pid}`,
      mode: "development",
    });

    io.adapter(createAdapter(redisPub, redisSub));

    io.use(async (socket, next) => {
      const request = socket.request as any;
      if (request?.user) {
        return next();
      }

      const headers = {
        ...socket.handshake.headers,
        ...(socket.handshake?.auth ?? {}),
      };

      const isAdminUI =
        headers.referer?.includes("https://admin.socket.io/") ||
        socket.nsp.name === "/admin";

      if (isAdminUI) {
        return next();
      }

      const token = headers["authorization"]?.replace("Bearer ", "");
      const accountType = (headers["account_type"] ||
        headers["account-type"]) as AccountTypes;

      if (!token || !accountType)
        return next(new CustomError("Pls Authenticate", 401));

      try {
        request.user = await this.getUser(accountType, token);
        request.token = token;
        request.accountType = accountType;
        //   console.log("SOCKETS:", { token, accountType });
        next();
      } catch (e: any) {
        return next(new CustomError("Pls Authenticate", 401));
      }
    });

    // io.engine.use(async (req, res, next) => {
    //   console.log("ran", "2");

    //   const isHandshake = req._query.sid === undefined;
    //   if (!isHandshake) {
    //     return next();
    //   }

    //   // Skip auth for admin UI namespace
    //   const isAdminUI = req.headers?.referer?.includes(
    //     "https://admin.socket.io/",
    //   );
    //   if (isAdminUI) {
    //     // console.log("Admin UI connected — skipping auth.");
    //     return next();
    //   }

    //   const auth: any = req.headers;
    //   // console.log("sockets - auth middleware");
    //   const token = auth["authorization"]?.replace("Bearer ", "");
    //   const accountType = (auth["account_type"] ||
    //     auth["account-type"]) satisfies AccountTypes;
    //   console.log("SOCKETS:", { token, accountType });

    //   if (!token && !accountType)
    //     return next(new CustomError("Pls Authenticate", 401));

    //   try {
    //     req.user = await this.getUser(accountType, token);
    //     // console.log(req.user.fullname);
    //     req.token = token;
    //     req.accountType = accountType;

    //     next();
    //   } catch (e: any) {
    //     console.log(e);
    //     // next(e);
    //     return next(new CustomError("Pls Authenticate", 401));
    //   }
    // });

    this.setupSubscribers();
    this.setupListeners(io);

    // Socket.io connection handling
    // io.of("/v2")
    io.on("connection", this.onConnection);

    return io;
  }

  setupSubscribers() {
    redisSub.subscribe(RedisSubChannels.driverLocationUpdates);
  }

  setupListeners(io: Server) {
    redisSub.on("message", (channel, message) => {
      //   console.log(channel, message);
      if (channel === RedisSubChannels.driverLocationUpdates) {
        const data = JSON.parse(message);
        // console.log({ data });

        // Broadcast to all clients in the delivery room
        io.to(`drivers/${data.driverId}`).emit("drivers/location", data);
      }
    });
  }

  onConnection = (socket: Socket) => {
    try {
      const { user, accountType } = socket.request as any;
      const userId = user._id;
      // console.log("A user connected to socket", socket.id, user.id);
      // the user ID is used as a room
      socket.join(`user:${userId}`);

      // pre join rooms.
      if (accountType === AccountTypes.admin) {
        socket.join(`admins:broadcast`);
      }

      // // async logic
      // (async () => {
      //   if (accountType === AccountTypes.driver) {
      //     await DriverService.makeOnline(user);
      //   }
      // })();

      socket.use(async ([event, ...args], next) => {
        const { request }: any = socket;
        // TODO:  cache the getUser Response with redis
        request.user = await this.getUser(request.accountType, request.token);
        //   console.log("sockets - middleware");
        next();
      });

      //   // You can segregate events into handlers for each account type (e.g., user, driver, admin, etc.).
      //   // For clarity, you could define per-type event wiring methods and call them conditionally here:

      //   if (accountType === AccountTypes.user) {
      //     this.setupUserEvents(socket, userId);
      //   } else if (accountType === AccountTypes.driver) {
      //     this.setupDriverEvents(socket, userId);
      //   } else if (accountType === AccountTypes.vendor) {
      //     this.setupVendorEvents(socket, userId);
      //   } else if (accountType === AccountTypes.staff) {
      //     this.setupStaffEvents(socket, userId);
      //   } else if (accountType === AccountTypes.admin) {
      //     this.setupAdminEvents(socket, userId);
      //   }

      //   // Example: You would implement methods like this below, outside the onConnection handler.
      //   // setupUserEvents(socket: Socket, userId: string) { ... }
      //   // setupDriverEvents(socket: Socket, userId: string) { ... }
      //   // etc.

      // USERS
      socket.on("users/profile", async () => {
        const user = await UserService.getById(userId);
        socket.emit("users/profile", user!.toJSON());
      });

      socket.on("join/driver", async (id) => {
        socket.join(`drivers/${id}`);
        socket.emit("join/driver", `drivers/${id}`);
      });

      socket.on("leave/driver", async (id) => {
        socket.leave(`drivers/${id}`);
        // socket.emit("leave/driver", `drivers/${id}`);
      });

      // DRIVERS
      socket.on("drivers/profile", async () => {
        const user = await DriverService.getById(userId);
        // console.log(user, userId);
        socket.emit("drivers/profile", user?.toJSON());
      });

      socket.on("drivers/update/location", async (location: ILocation) => {
        const data = await DriverLocationService.update(userId, location);
        socket.to(`drivers/${userId}`).emit("drivers/location", data);
      });

      // socket.on("notifications/notify", async (message: IMessage) => {
      //   const { user, accountType } = socket.request as any;
      //   try {
      //     await NotificationService.notifyUser(accountType, message);
      //   } catch (e) {
      //     return e;
      //   }
      // });

      // Handle disconnection
      socket.on("disconnect", async () => {
        try {
          const { user, accountType } = socket.request as any;

          if (user) {
            // Update user state to offline
            if (accountType === AccountTypes.driver) {
              console.log(
                "User disconnected, state updated to offline:",
                user.fullname,
              );
              // await DriverService.makeOffline(user);
              // user = Object.assign(user, update);
            }
          }
        } catch (error) {
          console.log("Socket Error ONDISCONNECT:", error);
        }
      });

      // socket.on('error', () => console.log("AN ERROR OCCUR WITH SOCKETS"))
    } catch (error) {
      console.log("Socket Error:", error);
    }
  };

  async isRoomActive(io: Server, room: string) {
    const key = `room_active:${room}`;

    // 1. Check Redis cache first
    const cached = await redisClient.get(key);
    if (cached === "true") return true;
    if (cached === "false") return false;

    // 2. Cache not found → check actual room
    const active = (io.sockets.adapter.rooms.get(room)?.size || 0) > 0;

    // 3. Store result in Redis with 1-minute expiration
    await redisClient.set(
      key,
      active ? "true" : "false",
      "EX",
      60, // expires after 60s
    );

    return active;
  }

  public static handler: RequestHandler = async (req, res, next) => {
    req.io = SocketServer.instance.io!;
    return next();
  };

  public static dispose() {
    if (SocketServer.instance && SocketServer.instance.io) {
      SocketServer.instance.io.close().catch((e) => {
        logger.error("Error closing Socket.IO server", e);
      });
    }
  }
}

export default SocketServer;
