// redis.ts
import ENV from "@/api/v1/constants/env.constant";
import Redis from "ioredis";

const redisUrl = ENV.REDIS_DB_URI || "redis://localhost:6379";

// Main client (GET, SET, GEO, etc.)
export const redisClient = new Redis(redisUrl, {
  maxRetriesPerRequest: null,
  enableReadyCheck: true,
});

// Publisher client (Socket.IO broadcasting)
export const redisPub = new Redis(redisUrl, {
  maxRetriesPerRequest: null,
});

// Subscriber client (Socket.IO subscribers)
export const redisSub = new Redis(redisUrl, {
  maxRetriesPerRequest: null,
});

// Events (optional)
redisClient.on("connect", () => console.log("Redis connected"));
redisClient.on("error", (err) => console.error("Redis error:", err));

redisPub.on("error", (err) => console.error("Redis Pub error:", err));
redisSub.on("error", (err) => console.error("Redis Sub error:", err));

export enum RedisSubChannels {
  driverLocationUpdates = "driverLocationUpdates",
}
