import Advert, {
  AdvertType,
  ActionType,
  IAdvert,
} from "../../models/Advert.model";
import Outlet from "../../models/Outlet.model";
import { CustomError } from "../../utils";
import { BaseServiceModel } from "../../utils/base";
import { AggregatePaginateResult } from "mongoose";

type CreateAdvertDTO = {
  advertType: AdvertType;
  imageUrl: IAdvert["imageUrl"];
  actionType: ActionType;
  title?: IAdvert["title"];
  active?: IAdvert["active"];
  startDate?: IAdvert["startDate"];
  endDate?: IAdvert["endDate"];
  isGlobal?: IAdvert["isGlobal"];
  businessId?: IAdvert["businessId"];
  outletId?: IAdvert["outletId"];
  radius?: IAdvert["radius"];
};

const DEFAULT_ADVERT_RADIUS = 4828; // ≈3 miles in meters

class IAdvertService extends BaseServiceModel<IAdvert> {
  static Model = Advert;

  async createAdvert(data: CreateAdvertDTO): Promise<IAdvert> {
    if (!data.advertType || !data.imageUrl) {
      throw new CustomError("Missing required fields", 400);
    }

    const {
      isGlobal = false,
      businessId,
      outletId,
      radius,
      active = true,
      ...restAdvertData
    } = data;

    const advertData = {
      ...restAdvertData,
      active,
    } as Omit<
      CreateAdvertDTO,
      "isGlobal" | "businessId" | "outletId" | "radius"
    > &
      Pick<CreateAdvertDTO, "active">;

    // Case 1: App-wide global advert
    if (isGlobal && !businessId && !outletId) {
      return Advert.create({
        ...advertData,
        isGlobal: true,
      });
    }

    // Case 2: Business-level advert (applies to all outlets of a business)
    if (businessId && !outletId) {
      return Advert.create({
        ...advertData,
        isGlobal: true,
        businessId,
      });
    }

    // Case 3: Outlet-specific advert (geo-based)
    if (outletId) {
      const outlet = await Outlet.findById(outletId).select(
        "geoLocation businessId",
      );

      if (!outlet) throw new CustomError("Outlet not found", 404);

      const coordinates = outlet.geoLocation?.coordinates;

      if (!coordinates || coordinates.length !== 2) {
        throw new CustomError("Outlet is missing geo coordinates", 400);
      }

      return Advert.create({
        ...advertData,
        isGlobal: false,
        businessId: businessId || outlet.businessId,
        outletId: outlet._id,
        geoLocation: {
          type: "Point",
          coordinates: coordinates as [number, number],
        },
        radius: radius ?? DEFAULT_ADVERT_RADIUS,
      });
    }

    throw new CustomError(
      "Missing valid advert target (global, business, or outlet)",
      400,
    );
  }

  // Paginated retrieval for admins
  async getAllAdverts(
    page?: number,
    limit?: number,
  ): Promise<AggregatePaginateResult<IAdvert>> {
    const aggOptions = {
      page: page ?? 1,
      limit: limit ?? 10,
    };

    const aggregation = Advert.aggregate([{ $sort: { createdAt: -1 } }]);
    return Advert.aggregatePaginate<IAdvert>(aggregation, aggOptions);
  }

  // Active adverts (global + nearby outlet adverts) — all aggregation-based
  async getActiveAdverts(lat?: number, lng?: number): Promise<IAdvert[]> {
    const now = new Date();

    const dateFilters = {
      active: true,
      $and: [
        {
          $or: [
            { startDate: { $exists: false } },
            { startDate: null },
            { startDate: { $lte: now } },
          ],
        },
        {
          $or: [
            { endDate: { $exists: false } },
            { endDate: null },
            { endDate: { $gte: now } },
          ],
        },
      ],
    };

    const hasCoordinates =
      typeof lat === "number" &&
      !Number.isNaN(lat) &&
      typeof lng === "number" &&
      !Number.isNaN(lng);

    // If no coordinates provided, just fetch global adverts
    if (!hasCoordinates) {
      const globalAggregation = await Advert.aggregate<IAdvert>([
        { $match: { ...dateFilters, isGlobal: true } },
        { $sort: { createdAt: -1 } },
      ]);
      return globalAggregation;
    }

    // Single aggregation with $geoNear + $unionWith for global adverts
    const adverts = await Advert.aggregate<IAdvert>([
      // 1️⃣ Nearby (location-based) adverts
      {
        $geoNear: {
          near: { type: "Point", coordinates: [lng as number, lat as number] },
          key: "geoLocation",
          query: { ...dateFilters, isGlobal: false },
          distanceField: "distanceFromUser",
          spherical: true,
        },
      },
      {
        $addFields: {
          effectiveRadius: { $ifNull: ["$radius", DEFAULT_ADVERT_RADIUS] },
        },
      },
      {
        $match: {
          $expr: { $lte: ["$distanceFromUser", "$effectiveRadius"] },
        },
      },
      {
        $project: {
          distanceFromUser: 0,
          effectiveRadius: 0,
        },
      },

      // 2️⃣ Union with global adverts (non-geo)
      {
        $unionWith: {
          coll: "adverts",
          pipeline: [
            { $match: { ...dateFilters, isGlobal: true } },
            { $project: { geoLocation: 0, radius: 0 } },
          ],
        },
      },
      {
        $lookup: {
          from: "outlets",
          localField: "outletId",
          foreignField: "_id",
          as: "outlet",
          pipeline: [
            {
              $project: {
                name: 1,
              },
            },
          ],
        },
      },
      {
        $unwind: {
          path: "$outlet",
          preserveNullAndEmptyArrays: true,
        },
      },
      // 3️⃣ Sort combined results
      { $sort: { createdAt: -1 } },
    ]);

    return adverts;
  }

  async deleteAllAdverts(): Promise<{ deletedCount?: number }> {
    const result = await Advert.deleteMany({});
    return { deletedCount: result.deletedCount };
  }
}

const AdvertService = new IAdvertService();
export default AdvertService;
