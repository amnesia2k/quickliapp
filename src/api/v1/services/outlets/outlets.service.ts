import mongoose, { ObjectId, Types } from "mongoose";
import Outlet, { IOutlet, IOutletModel } from "../../models/Outlet.model";
import { ILocation } from "../../models/User.model";
import { CustomError, isExistsNotFalsy, roundToDecimal } from "../../utils";
import Staff, {
  StaffRole,
  StaffStatus,
  IStaff,
} from "../../models/Staff.model";
import ENV from "../../constants/env.constant";
import { Parser } from "json2csv";
import Order from "../../models/Order.model";
import VendorTransaction from "../../models/VendorTransaction.model";
import Product from "../../models/Product.model";
import bankAccountService from "../bankaccount/bankaccount.service";
import Business from "../../models/Business.model";
import { BaseServiceModel } from "../../utils/base";
import moment from "moment";
import { buildSearchFilter } from "../../utils/search/search.filter.util";
import SocketServer from "../../app/sockets";
import FcmService from "../fcm/fcm.service";
import { userOutletProjectionExclusionList } from "./outlet.projection.constant";
import {
  DEFAULT_GROCERY_IMAGE,
  DEFAULT_RESTAURANT_IMAGE,
} from "./outlet.constants";

/**
 * OutletsService - Handles CRUD and management of outlets for a business.
 * Allows assigning staff to outlets, updating outlet info, and viewing outlets.
 */
export class OutletsService extends BaseServiceModel<IOutlet> {
  static Model: IOutletModel = Outlet;

  /**
   * Create a new outlet for a business.
   * @param businessId - The business to which the outlet belongs.
   * @param data - Outlet details.
   */
  async createOutlet(
    businessId: ObjectId,
    data: {
      name: string;
      phone?: string;
      email?: string;
      location: ILocation;
      openingHours?: {
        day: string;
        open: string;
        close: string;
      }[];
      managerId?: string;
      online?: boolean;
      status?: "active" | "inactive";
      isHq?: boolean;
      bankInfo?: {
        accountName: string;
        accountNumber: string;
        bankName: string;
        bankCode?: string;
      };
    },
  ) {
    const business = await Business.findById(businessId);

    if (business?.businessType === "single") {
      const outletCount = await Outlet.countDocuments({
        businessId,
      });
      if (outletCount > 0)
        throw new CustomError(
          "Creation of multiple outlets are reserved for Multiple Outlet businesses, Contact Support to Switch",
          400,
        );
    }

    // Optionally, check for duplicate outlet name for this business
    const existing = await Outlet.findOne({
      businessId,
      name: data.name,
    });
    if (existing) {
      throw new CustomError("Outlet with this name already exists.", 409);
    }

    const outlet = await Outlet.create({
      businessId,
      name: data.name,
      phone: data.phone,
      email: data.email,
      location: data.location,
      geoLocation: data.location
        ? {
            type: "Point",
            coordinates: [data.location.lng, data.location.lat],
          }
        : undefined,
      openingHours: data.openingHours,
      managerId: data.managerId,
      online: data.online ?? false,
      status: data.status ?? "active",
      isHq: data.isHq,
    });

    if (data.bankInfo) {
      // Set ownerId and ownerType for outlet
      const bankAccountData = {
        ...data.bankInfo,
        ownerId: outlet._id,
        ownerType: "Outlet",
        businessId: businessId,
        accountType: "nuban",
        currency: "NGN",
        country: "NG",
      };

      await bankAccountService.createBankAccount(bankAccountData);
    }

    return {
      message: "Outlet created successfully.",
      outlet,
    };
  }

  /**
   * Get all outlets for a business.
   * @param businessId - The business whose outlets to fetch.
   */
  async getOutletsByBusiness(
    businessId: string | ObjectId,
    query: { search?: string; page?: number; limit?: number } = {},
  ) {
    const filterStages: any[] = [];
    const businessObjectId = new Types.ObjectId(String(businessId));

    filterStages.push({
      $match: {
        businessId: businessObjectId,
      },
    });

    const searchFilter = buildSearchFilter(query, ["name", "email", "phone"]);
    if (searchFilter) {
      filterStages.push({ $match: searchFilter });
    }

    filterStages.push({
      $lookup: {
        from: "staffs",
        let: { outletId: "$_id" },
        pipeline: [
          {
            $match: {
              $expr: {
                $and: [
                  { $eq: ["$outletId", "$$outletId"] },
                  { $eq: ["$businessId", businessObjectId] },
                  { $eq: ["$role", "manager"] },
                ],
              },
            },
          },
          {
            $project: {
              password: 0,
              tokens: 0,
            },
          },
        ],
        as: "managers",
      },
    });

    filterStages.push({
      $addFields: {
        managersCount: { $size: "$managers" },
      },
    });

    const page = query.page ? Number(query.page) : 1;
    const limit = query.limit ? Number(query.limit) : 10;

    const pipeline = Outlet.aggregate(filterStages);

    const paginated = await Outlet.aggregatePaginate(pipeline, {
      page,
      limit,
      sort: { createdAt: -1 },
    });

    return paginated;
  }

  async getOutletsByBusinessMinified(
    businessId: string | ObjectId,
    query: { search?: string } = {},
  ): Promise<Pick<IOutlet, "_id" | "name">[]> {
    const businessObjectId = new Types.ObjectId(String(businessId));
    const searchFilter = buildSearchFilter(query, ["name"]);

    const filter = searchFilter
      ? { $and: [{ businessId: businessObjectId }, searchFilter] }
      : { businessId: businessObjectId };

    const outlets = await Outlet.find(filter)
      .select({ _id: 1, name: 1 })
      .sort({ name: 1 })
      .lean();

    return outlets as Pick<IOutlet, "_id" | "name">[];
  }

  /**
   * Get all outlets with advanced filtering, including businessCategory, location (lat/lng), and other filterable fields.
   * Outlets will be ranked by proximity to the provided lat/lng if present (closest first).
   * @param params - Filtering options:
   *   - businessCategory: "restaurant" | "grocery"
   *   - lat, lng, radius: for "near me" search (radius in meters, default 5000)
   *   - name, status, online, managerId, etc.
   *   - search: fuzzy match on outlet/business names and location fields
   *   - businessId: restrict to a specific business
   *   - pagination: page, limit
   */
  public async getOutlets(params: {
    businessCategory?: "restaurant" | "grocery";
    lat?: number;
    lng?: number;
    radius?: number; // in meters
    name?: string;
    status?: "active" | "inactive";
    online?: boolean;
    managerId?: string;
    businessId?: string;
    page?: number;
    limit?: number;
    sort?: any;
    userId?: string;
    search?: string;
  }) {
    // If lat/lng is provided, always rank by proximity (ignore sort if exists)
    const isGeo = isExistsNotFalsy(params.lat) && isExistsNotFalsy(params.lng);
    const filterStages = this.buildOutletFilterStages(params, isGeo);

    // If geolocation search, do not allow sort override except by nearest
    const options = {
      sort: isGeo ? { distance: 1 } : params.sort || { createdAt: -1 },
      page: params.page ?? 1,
      limit: params.limit ?? 20,
    };

    const aggregationPipeline = Outlet.aggregate(filterStages);
    const paginatedResults = await Outlet.aggregatePaginate(
      aggregationPipeline,
      options,
    );
    return {
      status: "success",
      data: paginatedResults,
    };
  }

  /**
   * Build aggregation pipeline stages for advanced outlet filtering and population.
   * If isGeo is true, $geoNear will ensure outlets are sorted closest first.
   */
  private buildOutletFilterStages(
    query: {
      businessCategory?: "restaurant" | "grocery";
      lat?: number;
      lng?: number;
      radius?: number;
      name?: string;
      status?: "active" | "inactive";
      online?: boolean;
      managerId?: string;
      businessId?: string;
      userId?: string;
      search?: string;
      state?: string;
      country?: string;
    },
    isGeo?: boolean,
  ): any[] {
    const filterStages: any[] = [];
    const searchFilter = buildSearchFilter(query, [
      "name",
      "business.name",
      "location.address",
      "location.city",
      "location.state",
    ]);

    // GEO query - state/country restriction is pushed down to $geoNear.query
    if (isGeo) {
      // Construct $geoNear.query with base filters
      const geoNearQuery: Record<string, any> = {
        visible: true,
        status: "active",
      };
      if (query.state) {
        geoNearQuery["location.state"] = { $regex: query.state, $options: "i" };
      }
      if (query.country) {
        geoNearQuery["location.country"] = {
          $regex: query.country,
          $options: "i",
        };
      }

      filterStages.push({
        $geoNear: {
          near: {
            type: "Point",
            coordinates: [Number(query.lng), Number(query.lat)],
          },
          distanceField: "distance",
          spherical: true,
          key: "geoLocation",
          query: geoNearQuery,
          // output distance in meters; we'll convert to KM in $addFields below
          distanceMultiplier: 1,
        },
      });
      // $geoNear ALWAYS sorts by distance ascending

      // Convert distance from meters to kilometers (and optionally round to 2 decimals)
      filterStages.push({
        $addFields: {
          distance: {
            $round: [{ $divide: ["$distance", 1000] }, 2],
          },
        },
      });
    } else {
      // For non-geo searches, do state/country scoping as a $match stage
      if (query.state) {
        filterStages.push({
          $match: {
            "location.state": { $regex: query.state, $options: "i" },
          },
        });
      }
      if (query.country) {
        filterStages.push({
          $match: {
            "location.country": { $regex: query.country, $options: "i" },
          },
        });
      }
    }

    // hide certain outlets
    filterStages.push({
      $lookup: {
        from: "products",
        let: { outletId: "$_id" },
        pipeline: [
          {
            $match: {
              $expr: {
                $eq: ["$outletId", "$$outletId"],
              },
              live: true,
              isVisible: true,
            },
          },
          { $limit: 1 }, // stops after first match
          {
            $project: {
              images: 1,
            },
          },
        ],
        as: "products",
      },
    });

    // Keep only outlets with at least 1 product
    filterStages.push({
      $match: {
        "products.0": { $exists: true },
      },
    });

    // Basic match for businessId
    if (query.businessId) {
      filterStages.push({
        $match: {
          businessId:
            typeof query.businessId === "string"
              ? new mongoose.Types.ObjectId(query.businessId)
              : query.businessId,
        },
      });
    }

    // Filter by name (partial, case-insensitive)
    if (query.name) {
      filterStages.push({
        $match: {
          name: { $regex: query.name, $options: "i" },
        },
      });
    }

    // Filter by status (but for $geoNear case, already filtered in query: {visible:true, status:'active'})
    if (!isGeo && query.status) {
      filterStages.push({
        $match: { status: query.status },
      });
    }

    // Filter by online
    if (typeof query.online === "boolean") {
      filterStages.push({
        $match: { online: query.online },
      });
    }

    // Filter by managerId
    if (query.managerId) {
      filterStages.push({
        $match: {
          managerId:
            typeof query.managerId === "string"
              ? new mongoose.Types.ObjectId(query.managerId)
              : query.managerId,
        },
      });
    }

    // Lookup and populate business details
    filterStages.push({
      $lookup: {
        from: "businesses",
        localField: "businessId",
        foreignField: "_id",
        as: "business",
      },
    });
    filterStages.push({
      $unwind: {
        path: "$business",
        preserveNullAndEmptyArrays: true,
      },
    });

    // Filter by businessCategory
    if (query.businessCategory) {
      filterStages.push({
        $match: { "business.businessCategory": query.businessCategory },
      });
    }

    if (searchFilter) {
      filterStages.push({ $match: searchFilter });
    }

    // Add computed averageRating and totalRating (for project, after filtering and lookup)
    filterStages.push({
      $addFields: {
        averageRating: {
          $round: [{ $ifNull: ["$averageRating", 0] }, 1],
        },
        totalRating: { $ifNull: ["$totalRating", 0] },

        image: {
          $cond: {
            if: {
              $and: [{ $ifNull: ["$image", false] }, { $ne: ["$image", ""] }],
            },
            then: "$image",
            else: {
              $let: {
                vars: {
                  productImage: {
                    $arrayElemAt: [
                      {
                        $ifNull: [
                          { $arrayElemAt: ["$products.images", 0] },
                          [],
                        ],
                      },
                      0,
                    ],
                  },
                },
                in: {
                  $cond: {
                    if: {
                      $and: [
                        { $ifNull: ["$$productImage", false] },
                        { $ne: ["$$productImage", ""] },
                      ],
                    },
                    then: "$$productImage",
                    else: {
                      $cond: {
                        if: {
                          $eq: ["$business.businessCategory", "restaurant"],
                        },
                        then: DEFAULT_RESTAURANT_IMAGE,
                        else: {
                          $cond: {
                            if: {
                              $eq: ["$business.businessCategory", "grocery"],
                            },
                            then: DEFAULT_GROCERY_IMAGE,
                            else: "$image",
                          },
                        },
                      },
                    },
                  },
                },
              },
            },
          },
        },
      },
    });

    // - Favourite logic
    if (query.userId && mongoose.Types.ObjectId.isValid(query.userId)) {
      const userObjectId = new mongoose.Types.ObjectId(query.userId);

      filterStages.push({
        $lookup: {
          from: "favouriteoutlets",
          let: { outletId: "$_id" },
          pipeline: [
            {
              $match: {
                $expr: {
                  $and: [
                    { $eq: ["$outletId", "$$outletId"] },
                    { $eq: ["$userId", userObjectId] },
                  ],
                },
              },
            },
            { $limit: 1 },
          ],
          as: "favouriteRefs",
        },
      });
      filterStages.push({
        $addFields: {
          favourite: { $gt: [{ $size: "$favouriteRefs" }, 0] },
        },
      });
    } else {
      filterStages.push({
        $addFields: {
          favourite: false,
        },
      });
    }

    // Project to clean up output (remove sensitive/unneeded fields)
    filterStages.push({
      $project: userOutletProjectionExclusionList,
    });

    // For non-geo cases, if sort on distance present, remove it; otherwise, respect the sort param in getOutlets

    return filterStages;
  }

  /**
   * Get a single outlet by its ID (and businessId for security).
   * @param outletId - The outlet's ID.
   * @param businessId - The business ID (to ensure ownership).
   */
  async getOutletById(
    outletId: string | ObjectId,
    businessId: string | ObjectId,
  ) {
    const outlet = await Outlet.findOne({ _id: outletId, businessId });
    if (!outlet) {
      throw new CustomError("Outlet not found.", 404);
    }
    return outlet;
  }

  // async deleteOutlet(outletId: string, businessId: string) {
  //   const outlet = await Outlet.findOneAndDelete({
  //     _id: outletId,
  //     businessId,
  //   });
  //   if (!outlet) {
  //     throw new CustomError("Outlet not found", 404);
  //   }
  //   return { message: "Outlet deleted successfully", outlet };
  // }

  async exportOutletsAsCSV() {
    // Fetch all outlets and populate business info
    const outlets = await Outlet.find()
      .populate("businessId", "name email phone")
      .lean();

    if (!outlets || outlets.length === 0) {
      return {
        csv: "",
        filename: "outlets.csv",
      };
    }

    const fields = [
      { label: "Outlet Id", value: "_id" },
      { label: "Outlet Name", value: "name" },
      { label: "Outlet Email", value: "email" },
      { label: "Outlet Phone", value: "phone" },
      {
        label: "Business Name",
        value: (row: any) => row.businessId?.name ?? "",
      },
      {
        label: "Business Email",
        value: (row: any) => row.businessId?.email ?? "",
      },
      { label: "Address", value: "location.address" },
      { label: "City", value: "location.city" },
      { label: "State", value: "location.state" },
      { label: "Status", value: "status" },
      { label: "Online", value: "online" },
      {
        label: "Wallet Balance",
        value: (row: any) => row.wallet?.balance ?? 0,
      },
      {
        label: "Created At",
        value: (row: any) =>
          row.createdAt ? moment(row.createdAt).toISOString() : "",
      },
    ];

    try {
      const parser = new Parser({ fields: fields.map((f) => f.label) });
      const mapped = outlets.map((row: any) => {
        const out: Record<string, any> = {};
        for (const field of fields) {
          let val;
          if (typeof field.value === "function") {
            val = field.value(row);
          } else if (field.value.includes(".")) {
            const parts = field.value.split(".");
            val = row[parts[0]]?.[parts[1]];
          } else {
            val = (row as any)[field.value];
          }
          if (val === null || typeof val === "undefined") val = "";
          out[field.label] = val;
        }
        return out;
      });
      const csv = parser.parse(mapped);
      return {
        csv,
        filename: `outlets_${ENV.NODE_ENV}_${moment().format("YYYYMMDD_HHmmss")}.csv`,
      };
    } catch (err) {
      throw new CustomError("Failed to export outlets as CSV", 500);
    }
  }
  async getOutletMetricsById(
    outletId: string | ObjectId,
    businessId: string | ObjectId,
  ) {
    const outletDocument = await Outlet.findOne(
      { _id: outletId, businessId },
      { averageRating: 1 },
    );
    if (!outletDocument) {
      throw new CustomError("Outlet not found.", 404);
    }

    const startOfToday = new Date();
    startOfToday.setHours(0, 0, 0, 0);
    const endOfToday = new Date();
    endOfToday.setHours(23, 59, 59, 999);

    const [ordersToday, productCount] = await Promise.all([
      Order.countDocuments({
        businessId,
        outletId,
        isDeleted: { $ne: true },
        createdAt: { $gte: startOfToday, $lte: endOfToday },
      }),
      Product.countDocuments({
        businessId,
        outletId,
        isDeleted: { $ne: true },
      }),
    ]);

    const averageRating = roundToDecimal(outletDocument.averageRating ?? 0);

    return {
      ordersToday,
      incomeToday: 0,
      productCount,
      averageRating,
    };
  }

  /**
   * Business-wide metrics used by the dashboards
   * - Top KPIs
   * - orderSummary: hourly today vs yesterday within opening hours
   * - multiOutletOverview: totals by outlet for today vs yesterday
   * - recentActivity: latest mixed feed from orders, products, staff
   */
  async getOutletMetrics(businessId: string | ObjectId) {
    // Cast to ObjectId for aggregation pipelines (aggregate does NOT auto-cast)
    const businessObjectId = new mongoose.Types.ObjectId(String(businessId));

    const outlets = await Outlet.find(
      { businessId },
      { status: 1, averageRating: 1, openingHours: 1, name: 1 },
    ).lean();

    const totalOrders = await Order.countDocuments({
      businessId,
      isDeleted: { $ne: true },
    });

    const totalOutlets = outlets.length;
    const outletIds = outlets.map((o) => o._id);
    const activeOutlets = outlets.filter((o) => o.status === "active").length;
    const averageRating = roundToDecimal(
      totalOutlets > 0
        ? outlets.reduce((sum, o) => sum + (o.averageRating ?? 0), 0) /
            totalOutlets
        : 0,
    );

    // Determine outlet working hours
    const defaultOpen = 8;
    const defaultClose = 22;
    const today = moment();
    const dayName = today.format("dddd");

    const openingHour = outlets[0]?.openingHours?.find(
      (h) => h.day === dayName,
    );
    const openHour = openingHour
      ? parseInt(openingHour.open.split(":")[0])
      : defaultOpen;
    const closeHour = openingHour
      ? parseInt(openingHour.close.split(":")[0])
      : defaultClose;

    // Build time windows with moment
    const todayStart = moment()
      .startOf("day")
      .hour(openHour)
      .minute(0)
      .second(0);
    const todayEnd = moment()
      .startOf("day")
      .hour(closeHour)
      .minute(59)
      .second(59);
    const yesterdayStart = moment(todayStart).subtract(1, "day");
    const yesterdayEnd = moment(todayEnd).subtract(1, "day");

    // Map outletId -> name for activity lookups
    const outletNameById = new Map<string, string>();
    outlets.forEach((o) => outletNameById.set(String(o._id), o.name));

    const [
      orderSummaryToday,
      orderSummaryYesterday,
      multiToday,
      multiYesterday,
      orderActivities,
      productActivities,
      staffActivities,
      revenueAgg,
    ] = await Promise.all([
      // Order summary (today)
      Order.aggregate([
        {
          $match: {
            businessId: businessObjectId,
            isDeleted: { $ne: true },
            createdAt: { $gte: todayStart.toDate(), $lte: todayEnd.toDate() },
          },
        },
        {
          $group: {
            _id: { $hour: "$createdAt" },
            totalSales: { $sum: "$total" },
          },
        },
        { $sort: { _id: 1 } },
        { $project: { hour: "$_id", totalSales: 1, _id: 0 } },
      ]),

      // Order summary (yesterday)
      Order.aggregate([
        {
          $match: {
            businessId: businessObjectId,
            isDeleted: { $ne: true },
            createdAt: {
              $gte: yesterdayStart.toDate(),
              $lte: yesterdayEnd.toDate(),
            },
          },
        },
        {
          $group: {
            _id: { $hour: "$createdAt" },
            totalSales: { $sum: "$total" },
          },
        },
        { $sort: { _id: 1 } },
        { $project: { hour: "$_id", totalSales: 1, _id: 0 } },
      ]),

      // Multi-outlet overview (today)
      Order.aggregate([
        {
          $match: {
            businessId: businessObjectId,
            isDeleted: { $ne: true },
            createdAt: {
              $gte: moment().startOf("day").toDate(),
              $lte: moment().endOf("day").toDate(),
            },
          },
        },
        { $group: { _id: "$outletId", totalSales: { $sum: "$total" } } },
        {
          $lookup: {
            from: "outlets",
            localField: "_id",
            foreignField: "_id",
            as: "outlet",
          },
        },
        { $unwind: { path: "$outlet", preserveNullAndEmptyArrays: true } },
        {
          $project: {
            outletId: "$_id",
            outletName: "$outlet.name",
            totalSales: 1,
            _id: 0,
          },
        },
        { $sort: { totalSales: -1 } },
      ]),

      // Multi-outlet overview (yesterday)
      Order.aggregate([
        {
          $match: {
            businessId: businessObjectId,
            isDeleted: { $ne: true },
            createdAt: {
              $gte: moment().subtract(1, "day").startOf("day").toDate(),
              $lte: moment().subtract(1, "day").endOf("day").toDate(),
            },
          },
        },
        { $group: { _id: "$outletId", totalSales: { $sum: "$total" } } },
        {
          $lookup: {
            from: "outlets",
            localField: "_id",
            foreignField: "_id",
            as: "outlet",
          },
        },
        { $unwind: { path: "$outlet", preserveNullAndEmptyArrays: true } },
        {
          $project: {
            outletId: "$_id",
            outletName: "$outlet.name",
            totalSales: 1,
            _id: 0,
          },
        },
        { $sort: { totalSales: -1 } },
      ]),

      // Recent orders
      Order.find(
        { businessId, isDeleted: { $ne: true } },
        {
          orderId: 1,
          status: 1,
          total: 1,
          outletId: 1,
          createdAt: 1,
          updatedAt: 1,
        },
      )
        .sort({ updatedAt: -1 })
        .limit(10)
        .lean(),

      // Recent product updates
      Product.find(
        { businessId, isDeleted: { $ne: true } },
        { name: 1, inStock: 1, outletId: 1, updatedAt: 1 },
      )
        .sort({ updatedAt: -1 })
        .limit(10)
        .lean(),

      // Recent staff additions
      Staff.find(
        { businessId },
        { fullname: 1, name: 1, outletId: 1, createdAt: 1 },
      )
        .sort({ createdAt: -1 })
        .limit(10)
        .lean(),

      // Total revenue from completed orders (vendor payout after platform commission)
      // Order.aggregate([
      //   {
      //     $match: {
      //       businessId: businessObjectId,
      //       status: "completed",
      //     },
      //   },
      //   { $group: { _id: null, total: { $sum: "$meta.payoutSummary.vendor.payoutAmount" } } },
      // ]),

      // Total revenue = sum of pending + successful vendor transactions for this business's outlets
      VendorTransaction.aggregate([
        {
          $match: {
            ownerId: { $in: outletIds },
            transactionType: "credit",
            status: { $in: ["pending", "successful"] },
          },
        },
        { $group: { _id: null, total: { $sum: "$amount" } } },
      ]),
    ]);

    const totalRevenue = revenueAgg?.[0]?.total ?? 0;

    const recentActivity = [
      ...orderActivities.map((o) => ({
        type: "order" as const,
        message: `Order #${o.orderId} ${o.status}`,
        outletId: o.outletId,
        outletName: outletNameById.get(String(o.outletId)) || undefined,
        amount: o.total,
        createdAt: o.updatedAt ?? o.createdAt,
      })),
      ...productActivities
        .filter((p) => p.updatedAt)
        .map((p) => ({
          type: "product" as const,
          message: `Menu updated: "${p.name}" ${p.inStock ? "in stock" : "out of stock"}`,
          outletId: p.outletId,
          outletName: outletNameById.get(String(p.outletId)) || undefined,
          createdAt: p.updatedAt,
        })),
      ...staffActivities.map((s) => ({
        type: "staff" as const,
        message: `New staff added${s.fullname || s.name ? `: ${s.fullname || s.name}` : ""}`,
        outletId: s.outletId,
        outletName: outletNameById.get(String(s.outletId)) || undefined,
        createdAt: s.createdAt,
      })),
    ]
      .sort(
        (a, b) =>
          new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
      )
      .slice(0, 10);

    return {
      totalOrders,
      totalRevenue,
      totalOutlets,
      activeOutlets,
      averageRating,
      orderSummary: {
        today: orderSummaryToday,
        yesterday: orderSummaryYesterday,
      },
      multiOutletOverview: {
        today: multiToday,
        yesterday: multiYesterday,
      },
      recentActivity,
    };
  }

  /**
   * Update an outlet's details.
   * @param outletId - The outlet's ID.
   * @param businessId - The business ID (to ensure ownership).
   * @param updateData - Fields to update.
   */
  async updateOutlet(
    outletId: string | ObjectId,
    businessId: string | ObjectId,
    updateData: Partial<{
      name: string;
      phone?: string;
      email?: string;
      location?: ILocation;
      openingHours?: {
        day: string;
        open: string;
        close: string;
      }[];
      managerId?: string;
      online?: boolean;
      status?: "active" | "inactive";
      image?: string;
    }>,
  ) {
    // Only allow update if outlet belongs to business
    const outlet = await Outlet.findOneAndUpdate(
      { _id: outletId, businessId },
      { $set: updateData },
      { new: true },
    );
    if (!outlet) {
      throw new CustomError("Outlet not found or not owned by business.", 404);
    }
    return {
      message: "Outlet updated successfully.",
      outlet,
    };
  }

  /**
   * Delete an outlet.
   * @param outletId - The outlet's ID.
   * @param businessId - The business ID (to ensure ownership).
   */
  async deleteOutlet(
    outletId: string | ObjectId,
    businessId: string | ObjectId,
  ) {
    const outlets = await Outlet.find({ businessId }).countDocuments();
    if (outlets <= 1) {
      throw new CustomError("Cannot Delete This outlet at this Period!", 404);
    }

    const orders = await Order.find({
      outletId: outletId,
    });
    if (orders.length > 0) {
      throw new CustomError("Cannot Delete This outlet at this Period!", 404);
    }

    // const outlet = await Outlet.findOneAndUpdate(
    //   { _id: outletId, businessId },
    //   {
    //     isDeleted: true,
    //   },
    // );
    const outlet = await Outlet.findOneAndDelete({
      _id: outletId,
      businessId,
      isHq: { $ne: true },
    });
    if (!outlet) {
      throw new CustomError("Outlet not found or not owned by business.", 404);
    }
    // Optionally, remove outletId from all staff assigned to this outlet
    await Staff.updateMany(
      { outletId: outletId },
      { $unset: { outletId: "" } },
    );

    // delete product
    // delete categories

    return {
      message: "Outlet deleted successfully.",
      outlet,
    };
  }

  // /**
  //  * Assign a staff member as manager to an outlet.
  //  * @param outletId - The outlet's ID.
  //  * @param businessId - The business ID (to ensure ownership).
  //  * @param staffId - The staff's ID to assign as manager.
  //  */
  // async assignManagerToOutlet(
  //   outletId: string | ObjectId,
  //   businessId: string | ObjectId,
  //   staffId: string | ObjectId,
  // ) {
  //   // Ensure staff exists and belongs to the business
  //   const staff = await Staff.findOne({ _id: staffId, businessId });
  //   if (!staff) {
  //     throw new CustomError("Staff not found for this business.", 404);
  //   }

  //   const outlet = await Outlet.findOneAndUpdate(
  //     { _id: outletId, businessId },
  //     { $set: { managerId: staffId } },
  //     { new: true },
  //   );
  //   if (!outlet) {
  //     throw new CustomError("Outlet not found or not owned by business.", 404);
  //   }
  //   // Optionally, set staff's outletId and role to "manager"
  //   await Staff.findByIdAndUpdate(staffId, {
  //     $set: { outletId: outletId, role: "manager" },
  //   });

  //   return {
  //     message: "Manager assigned to outlet successfully.",
  //     outlet,
  //   };
  // }

  // /**
  //  * Remove the manager from an outlet (set managerId to null).
  //  * @param outletId - The outlet's ID.
  //  * @param businessId - The business ID (to ensure ownership).
  //  */
  // async removeManagerFromOutlet(
  //   outletId: string | ObjectId,
  //   businessId: string | ObjectId,
  // ) {
  //   // Find the outlet and get the current managerId
  //   const outlet = await Outlet.findOne({ _id: outletId, businessId });
  //   if (!outlet) {
  //     throw new CustomError("Outlet not found or not owned by business.", 404);
  //   }
  //   const managerId = outlet.managerId;

  //   // Remove managerId from outlet
  //   outlet.managerId = undefined;
  //   await outlet.save();

  //   // Optionally, update the staff's role/outletId if needed
  //   if (managerId) {
  //     await Staff.findByIdAndUpdate(managerId, {
  //       $unset: { outletId: "" },
  //       $set: { role: "support" }, // demote to support
  //     });
  //   }

  //   return {
  //     message: "Manager removed from outlet.",
  //     outlet,
  //   };
  // }

  /**
   * Get all outlets managed by a specific staff member.
   * @param staffId - The staff's ID.
   */
  async getOutletsByManager(staffId: string | ObjectId) {
    const outlets = await Outlet.find({ managerId: staffId });
    return outlets;
  }

  /**
   * Add a staff to an outlet (assign outletId and role).
   * @param businessId - The business ID (to ensure ownership).
   * @param outletId - The outlet's ID.
   * @param staffId - The staff's ID to assign.
   * @param role - The role to assign to the staff (default: "support").
   */
  async addStaffToOutlet(
    businessId: string | ObjectId,
    outletId: string | ObjectId,
    staffId: string | ObjectId,
    role: StaffRole = "support",
  ) {
    // Ensure staff exists and belongs to the business
    const staff = await Staff.findOne({ _id: staffId, businessId });
    if (!staff) {
      throw new CustomError("Staff not found for this business.", 404);
    }

    // Ensure outlet exists and belongs to the business
    const outlet = await Outlet.findOne({ _id: outletId, businessId });
    if (!outlet) {
      throw new CustomError("Outlet not found for this business.", 404);
    }

    // Assign staff to outlet and set role
    staff.outletId = outletId as ObjectId;
    staff.role = role;
    await staff.save();

    return {
      message: "Staff added to outlet successfully.",
      staff: staff.toJSON(),
    };
  }

  /**
   * Remove a staff from an outlet (unset outletId and optionally demote role).
   * @param businessId - The business ID (to ensure ownership).
   * @param staffId - The staff's ID to remove from outlet.
   */
  async removeStaffFromOutlet(
    businessId: string | ObjectId,
    staffId: string | ObjectId,
  ) {
    // Ensure staff exists and belongs to the business
    const staff = await Staff.findOne({ _id: staffId, businessId });
    if (!staff) {
      throw new CustomError("Staff not found for this business.", 404);
    }

    // Remove outletId and optionally demote role to "support" if not already
    staff.outletId = undefined;
    if (staff.role !== "support") {
      staff.role = "support";
    }
    await staff.save();

    return {
      message: "Staff removed from outlet successfully.",
      staff: staff.toJSON(),
    };
  }

  /**
   * Get all staff assigned to an outlet.
   * @param outletId - The outlet's ID.
   * @param businessId - The business ID (to ensure ownership).
   */
  async getStaffByOutlet(
    outletId: string | ObjectId,
    businessId: string | ObjectId,
    query: { search?: string } = {},
  ) {
    const match: any = { outletId, businessId };
    const search = buildSearchFilter(query, ["fullName", "email", "phone"]);
    const filter = search ? { ...match, ...search } : match;

    const staffList = await Staff.find(filter);
    return staffList.map((s) => s.toJSON());
  }

  async getOutletExpanedInfo(outletId: ObjectId | string) {
    const result = await Outlet.aggregate([
      { $match: { _id: new mongoose.Types.ObjectId(String(outletId)) } },
      // Select base outlet fields
      {
        $project: {
          name: 1,
          isHq: 1,
          email: 1,
          businessId: 1,
        },
      },

      // Join business
      {
        $lookup: {
          from: "businesses",
          localField: "businessId",
          foreignField: "_id",
          as: "business",
          pipeline: [
            {
              $project: { ownerId: 1 },
            },
          ],
        },
      },
      { $unwind: { path: "$business", preserveNullAndEmptyArrays: true } },
      // Join vendor
      {
        $lookup: {
          from: "vendors",
          localField: "business.ownerId",
          foreignField: "_id",
          as: "vendor",
          pipeline: [
            {
              $project: { fcmToken: 1 },
            },
          ],
        },
      },
      { $unwind: { path: "$vendor", preserveNullAndEmptyArrays: true } },

      // Final shape
      // {
      //   $project: {
      //     name: 1,
      //     isHq: 1,
      //     email: 1,
      //     businessId: 1,
      //     // vendor: 1,
      //     // fcmToken: { $ifNull: ["$vendor.fcmToken", null] },
      //     // vendorId: "$vendor._id",
      //   },
      // },
    ]);

    return result[0] || {};
  }

  notifyBusiness = async (
    outletId: string | ObjectId,
    {
      data,
      notification,
    }: {
      data: any;
      notification: {
        title: string;
        body: string;
      };
    },
  ) => {
    const outlet = await this.getOutletExpanedInfo(outletId);

    type FcmUser = { _id: string; fcmToken: string };
    const staffs: FcmUser[] = await Staff.find({
      outletId: outlet._id,
      fcmToken: { $ne: null },
    }).select("fcmToken");

    // if (outlet.isHq) {
    const vendor = outlet.vendor;
    if (vendor) {
      staffs.unshift(vendor);
    }
    // }

    console.log({ staffs });

    return await Promise.all(
      staffs.map(async (user) => {
        const token = user.fcmToken;

        SocketServer.instance.io.sockets
          .to(`user:${user._id}`)
          .emit("order/update", data);

        return await FcmService.send({
          token,
          notification,
          data,
        });
      }),
    );
  };
}

export default new OutletsService();
