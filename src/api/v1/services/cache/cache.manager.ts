import { redisClient } from "@/db/redis";
import logger from "../../utils/logger/logger.util";

class CacheManager {
  /**
   * Wraps a function with caching logic.
   * If the key exists in Redis, returns the cached value.
   * Otherwise, calls the callback, saves the result to Redis, and returns it.
   *
   * @param key Redis key
   * @param callback Async function to call if cache miss
   * @param ttl Expiry time in seconds
   * @returns The result of the callback or the cached value
   */
  async wrap<T>(
    key: string,
    callback: () => Promise<T>,
    ttl: number = 3600,
  ): Promise<T> {
    try {
      // 1. Try to get from cache
      const cachedValue = await redisClient.get(key);
      if (cachedValue) {
        // logger.info(`Cache hit for key: ${key}`, JSON.parse(cachedValue));
        return JSON.parse(cachedValue) as T;
      }

      // 2. Cache miss - call callback
      // logger.info(`Cache miss for key: ${key}`);
      const result = await callback();

      // 3. Store in cache if result is not null/undefined
      if (result !== null && result !== undefined) {
        await redisClient.set(key, JSON.stringify(result), "EX", ttl);
      }

      return result;
    } catch (error) {
      logger.error(`CacheManager Error (key: ${key}):`, error);
      // Fallback to calling the callback on error
      return callback();
    }
  }

  /**
   * Deletes a key from cache
   * @param key
   */
  async del(key: string): Promise<void> {
    await redisClient.del(key);
  }

  /**
   * Get value from cache
   * @param key
   */
  async get(key: string): Promise<string | null> {
    return await redisClient.get(key);
  }

  /**
   * Set value in cache
   * @param key
   * @param value
   * @param args - e.g., ["EX", 600, "NX"]
   */
  async set(
    key: string,
    value: string,
    ...args: (string | number)[]
  ): Promise<string | null> {
    return await redisClient.set(key, value, ...(args as any));
  }
}

export default new CacheManager();
