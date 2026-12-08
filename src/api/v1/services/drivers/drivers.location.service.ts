// services/driverLocation.service.ts
import { redisClient, redisPub, RedisSubChannels } from "@/db/redis";
import { DriverLocation } from "../../models/DriverLocation.model";
import { ILocation } from "../../models/User.model";
import SocketServer from "../../app/sockets";
import { sanitizeForm } from "../../utils";
import { logger } from "../../utils/logger/logger.util";

class DriverLocationServiceImpl {
  /**
   * Update location (MongoDB + Redis + Socket Pub)
   */
  async updateLocation(driverId: string, update: ILocation) {
    const { lng, lat } = update;

    // 1. Update MongoDB (persistent)
    await DriverLocation.findOneAndUpdate(
      { driverId },
      {
        driverId,
        ...sanitizeForm(update),
        location: { type: "Point", coordinates: [lng, lat] },
      },
      { upsert: true },
    );

    const data = JSON.stringify({
      ...update,
      updatedAt: new Date(),
      driverId,
    });

    // // 2. Cache in Redis (fast lookup)
    await redisClient.set(`driver:${driverId}:location`, data, "EX", 60);

    // SocketServer.instance.io
    //   .to(`drivers/${driverId}`)
    //   .emit("drivers/location", data);

    // // 3. Publish for Socket.IO to broadcast
    await redisPub.publish(RedisSubChannels.driverLocationUpdates, data);

    return true;
  }

  async update(driverId: string, update: ILocation) {
    // logger.info("Update Via Sockets");
    // logger.info({ driverId, ...update });

    const { lng, lat } = update;

    // 1. Update MongoDB (persistent)
    await DriverLocation.findOneAndUpdate(
      { driverId },
      {
        driverId,
        ...sanitizeForm(update),
        location: { type: "Point", coordinates: [lng, lat] },
      },
      { upsert: true },
    );

    const data = JSON.stringify({
      ...update,
      updatedAt: new Date(),
      driverId,
    });

    // // 2. Cache in Redis (fast lookup)
    await redisClient.set(`driver:${driverId}:location`, data, "EX", 60);

    return data;
  }

  /**
   * Get driver location quickly from Redis then fallback to DB
   */
  async getLocation(driverId: string) {
    const cached = await redisClient.get(`driver:${driverId}:location`);
    if (cached) return JSON.parse(cached);

    const doc = await DriverLocation.findOne({ driverId }).lean();
    if (!doc) return null;

    return {
      ...doc,
      lat: doc.location.coordinates[1],
      lng: doc.location.coordinates[0],
    };
  }

  /**
   * Find nearby drivers using geospatial aggregation and filter for online drivers.
   *
   * This returns driver location info plus driver fields including 'online'.
   */
  /**
   * Test geospatial query with $geoNear.
   * This is now hardcoded to use the pickup location you gave from @index.ts (lat/lng).
   * Just returns the location docs near this point.
   */
  /**
   * Find nearby drivers using geospatial aggregation and populate with driver info.
   * Returns driver's location and driver (profile) fields.
   */

  async findNearbyDrivers(
    lat: number,
    lng: number,
    radiusInKm: number = 10,
    limit: number = 15,
    excludeList: string[] = [],
  ): Promise<INearbyDriver[]> {
    const maxDistance = radiusInKm * 1000;

    // Aggregation with $geoNear, then lookup the Driver profile
    return await DriverLocation.aggregate([
      {
        $geoNear: {
          near: {
            type: "Point",
            coordinates: [lng, lat], // [longitude, latitude]
          },
          distanceField: "distance",
          maxDistance,
          key: "location",
          spherical: true,
          distanceMultiplier: 1.91,
          query:
            excludeList.length > 0
              ? {
                  driverId: { $nin: excludeList },
                }
              : {},
        },
      },
      {
        $addFields: {
          distance: { $divide: ["$distance", 1000] }, // Convert to km
        },
      },

      // {
      //   $addFields: {
      //     driverObjectId: { $toObjectId: "$driverId" },
      //   },
      // },
      // Join with the Driver collection by driverId
      {
        $lookup: {
          from: "drivers",
          localField: "driverId",
          foreignField: "_id",
          as: "driver",
        },
      },

      {
        $match: {
          "driver.online": true,
          "driver.isFullyVerified": true,
        },
      },
      // Unwind the driver info (flatten result)
      { $unwind: "$driver" },
      { $limit: limit },

      {
        $project: {
          _id: 1,
          driverId: 1,
          location: 1,
          distance: 1,
          address: 1,
          city: 1,
          state: 1,
          country: 1,
          placeId: 1,
          updatedAt: 1,
          "driver._id": 1,
          "driver.fullname": 1,
          "driver.phone": 1,
          "driver.driverType": 1,
          "driver.profilePicture": 1,
          "driver.vehicleType": 1,
          "driver.currentVehicle": 1,
          "driver.online": 1,
          "driver.fcmToken": 1,
          "driver.role": 1,
        },
      },
    ]);
  }

  async findNearbyDriversExtended(
    lat: number,
    lng: number,
    radiusInKm: number = 10,
    limit: number = 10,
  ): Promise<INearbyDriver[]> {
    const maxDistance = radiusInKm * 1000;

    // Aggregation with $geoNear, then lookup the Driver profile
    return await DriverLocation.aggregate([
      {
        $geoNear: {
          near: {
            type: "Point",
            coordinates: [lng, lat], // [longitude, latitude]
          },
          distanceField: "distance",
          maxDistance,
          key: "location",
          spherical: true,
        },
      },
      {
        $addFields: {
          distance: { $divide: ["$distance", 1000] }, // Convert to km
        },
      },

      // {
      //   $addFields: {
      //     driverObjectId: { $toObjectId: "$driverId" },
      //   },
      // },
      // Join with the Driver collection by driverId
      {
        $lookup: {
          from: "drivers",
          localField: "driverId",
          foreignField: "_id",
          as: "driver",
        },
      },

      {
        $match: {
          "driver.online": true,
          "driver.isFullyVerified": true,
        },
      },
      // Unwind the driver info (flatten result)
      { $unwind: "$driver" },
      { $limit: limit },

      // Lookup the latest enabled vehicle of the rider, if any
      {
        $lookup: {
          from: "vehicles",
          let: { did: "$driverId" },
          pipeline: [
            {
              $match: {
                $expr: {
                  $and: [
                    { $eq: ["$driverId", "$$did"] },
                    { $eq: ["$enabled", true] },
                  ],
                },
              },
            },
            { $sort: { createdAt: -1 } },
            { $limit: 1 },
          ],
          as: "driverVehicle",
        },
      },
      // Unwind driverVehicle so if no vehicle found, you get null (not lost doc)
      { $unwind: { path: "$driverVehicle", preserveNullAndEmptyArrays: true } },

      {
        $project: {
          _id: 1,
          driverId: 1,
          location: 1,
          distance: 1,
          address: 1,
          city: 1,
          state: 1,
          country: 1,
          placeId: 1,
          updatedAt: 1,
          "driver._id": 1,
          "driver.fullname": 1,
          "driver.phone": 1,
          "driver.driverType": 1,
          "driver.profilePicture": 1,
          "driver.vehicleType": 1,
          "driver.currentVehicle": "$driverVehicle",
          "driver.online": 1,
          "driver.fcmToken": 1,
          "driver.role": 1,
        },
      },
    ]);
  }
}

/**
 * Interface for the returned nearby driver object in findNearbyDrivers.
 */
export interface INearbyDriver {
  _id: any;
  driverId: any;
  location: {
    type: "Point";
    coordinates: [number, number];
  };
  distance: number;
  driver: {
    _id: any;
    fullname: string;
    phone: string;
    driverType: string;
    profilePicture: string;
    vehicleType: string;
    currentVehicle: any;
    online: boolean;
    fcmToken: string;
    role: string;
  };
}

const DriverLocationService = new DriverLocationServiceImpl();
export default DriverLocationService;
