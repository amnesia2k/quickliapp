import User from "@/api/v1/models/User.model";
import Vendor from "@/api/v1/models/Vendor.model";
import Driver from "@/api/v1/models/Driver.model";
import FcmService from "@/api/v1/services/fcm/fcm.service";
import UserAddress from "@/api/v1/models/UserAddress.model";
import Outlet from "@/api/v1/models/Outlet.model";
import Business from "@/api/v1/models/Business.model";
import { CustomError } from "@/api/v1/utils";

interface BroadcastPayload {
  audience: "riders" | "users" | "vendors" | "all";
  title: string;
  message: string;
  location?: string;
}

class AdminAnnouncementServiceImpl {
  async getLocations({
    search,
    scope = "city",
    page = 1,
    limit = 20,
  }: {
    search?: string;
    scope?: "address" | "city" | "state" | "country" | "all";
    page?: number;
    limit?: number;
  }) {
    if (!search && scope === "address") {
      throw new CustomError(
        "Search query is required when scope is address",
        400,
      );
    }

    const regex = search ? new RegExp(search, "i") : null;
    const skip = (page - 1) * limit;
    const isAggScope = scope === "address" || scope === "all";

    const buildPipeline = (flat: boolean) => {
      if (!isAggScope) {
        const f = flat ? scope : `location.${scope}`;
        return [
          {
            $match: regex
              ? { [f]: regex }
              : { [f]: { $exists: true, $nin: [null, ""] } },
          },
          { $project: { val: `$${f}` } },
        ];
      }

      const [addr, city, state, country] = flat
        ? ["$address", "$city", "$state", "$country"]
        : [
            "$location.address",
            "$location.city",
            "$location.state",
            "$location.country",
          ];

      const fields = [addr, city, state, country];
      const matchFilter = regex
        ? { $or: fields.map((f) => ({ [f.slice(1)]: regex })) }
        : {
            $or: fields.map((f) => ({
              [f.slice(1)]: { $exists: true, $nin: [null, ""] },
            })),
          };

      return [
        { $match: matchFilter },
        {
          $project: {
            val: {
              $reduce: {
                input: {
                  $filter: {
                    input: fields,
                    cond: {
                      $and: [
                        { $ne: ["$$this", null] },
                        { $ne: ["$$this", ""] },
                      ],
                    },
                  },
                },
                initialValue: "",
                in: {
                  $cond: [
                    { $eq: ["$$value", ""] },
                    "$$this",
                    { $concat: ["$$value", ", ", "$$this"] },
                  ],
                },
              },
            },
          },
        },
      ];
    };

    // Note: collection name strings must match your actual MongoDB collection names
    const unionSources = [
      { coll: "users", flat: false },
      { coll: "outlets", flat: false },
      { coll: "drivers", flat: false },
      // { coll: "vendors", flat: false },
    ];

    const [{ docs, total }] = await UserAddress.aggregate([
      ...buildPipeline(true),
      ...unionSources.map(({ coll, flat }) => ({
        $unionWith: { coll, pipeline: buildPipeline(flat) },
      })),
      { $group: { _id: "$val" } },
      { $match: { _id: { $nin: [null, ""] } } },
      {
        $facet: {
          total: [{ $count: "count" }],
          docs: [{ $skip: skip }, { $limit: limit }],
        },
      },
    ]);

    const totalDocs = total[0]?.count ?? 0;
    const totalPages = Math.ceil(totalDocs / limit);

    return {
      docs: docs.map((r: any) => r._id),
      totalDocs,
      limit,
      totalPages,
      page,
      pagingCounter: skip + 1,
      hasPrevPage: page > 1,
      hasNextPage: page < totalPages,
      prevPage: page > 1 ? page - 1 : null,
      nextPage: page < totalPages ? page + 1 : null,
    };
  }

  //  async getLocations({
  //   search,
  //   scope = "city",
  //   page = 1,
  //   limit = 20,
  // }: {
  //   search?: string;
  //   scope?: "address" | "city" | "state" | "country" | "all";
  //   page?: number;
  //   limit?: number;
  // }) {
  //   if (!search && scope === "address") {
  //     throw new CustomError(
  //       "Search query is required when scope is address",
  //       400,
  //     );
  //   }

  //   const regex = search ? new RegExp(search, "i") : null;
  //   const skip = (page - 1) * limit;
  //   const isAggScope = scope === "address" || scope === "all";

  //   const buildPipeline = (flat: boolean, coll: string) => {
  //     if (!isAggScope) {
  //       const f = flat ? scope : `location.${scope}`;
  //       return [
  //         {
  //           $match: regex
  //             ? { [f]: regex }
  //             : { [f]: { $exists: true, $nin: [null, ""] } },
  //         },
  //         {
  //           $project: {
  //             val: `$${f}`,
  //             originalId: "$_id",
  //             fullname: "$fullname",
  //             name: "$name",
  //             userId: "$userId",
  //             sourceCollection: coll
  //           }
  //         },
  //       ];
  //     }

  //     const [addr, city, state, country] = flat
  //       ? ["$address", "$city", "$state", "$country"]
  //       : [
  //           "$location.address",
  //           "$location.city",
  //           "$location.state",
  //           "$location.country",
  //         ];

  //     const fields = [addr, city, state, country];
  //     const matchFilter = regex
  //       ? { $or: fields.map((f) => ({ [f.slice(1)]: regex })) }
  //       : {
  //           $or: fields.map((f) => ({
  //             [f.slice(1)]: { $exists: true, $nin: [null, ""] },
  //           })),
  //         };

  //     return [
  //       { $match: matchFilter },
  //       {
  //         $project: {
  //           originalId: "$_id",
  //           fullname: "$fullname",
  //           name: "$name",
  //           userId: "$userId",
  //           sourceCollection: coll,
  //           val: {
  //             $reduce: {
  //               input: {
  //                 $filter: {
  //                   input: fields,
  //                   cond: {
  //                     $and: [
  //                       { $ne: ["$$this", null] },
  //                       { $ne: ["$$this", ""] },
  //                     ],
  //                   },
  //                 },
  //               },
  //               initialValue: "",
  //               in: {
  //                 $cond: [
  //                   { $eq: ["$$value", ""] },
  //                   "$$this",
  //                   { $concat: ["$$value", ", ", "$$this"] },
  //                 ],
  //               },
  //             },
  //           },
  //         },
  //       },
  //     ];
  //   };

  //   // Note: collection name strings must match your actual MongoDB collection names
  //   const unionSources = [
  //     { coll: "users", flat: false },
  //     { coll: "outlets", flat: false },
  //     { coll: "drivers", flat: false },
  //     { coll: "vendors", flat: false },
  //   ];

  //   const [{ docs, total }] = await UserAddress.aggregate([
  //     ...buildPipeline(true, UserAddress.collection.name),
  //     ...unionSources.map(({ coll, flat }) => ({
  //       $unionWith: { coll, pipeline: buildPipeline(flat, coll) },
  //     })),
  //     {
  //       $group: {
  //         _id: "$val",
  //         sources: {
  //           $push: {
  //             id: "$originalId",
  //             fullname: "$fullname",
  //             name: "$name",
  //             userId: "$userId",
  //             collection: "$sourceCollection"
  //           }
  //         }
  //       }
  //     },
  //     { $match: { _id: { $nin: [null, ""] } } },
  //     {
  //       $facet: {
  //         total: [{ $count: "count" }],
  //         docs: [{ $skip: skip }, { $limit: limit }],
  //       },
  //     },
  //   ]);

  //   console.log("getLocations - Sources for each location:", JSON.stringify(docs, null, 2));

  //   const totalDocs = total[0]?.count ?? 0;
  //   const totalPages = Math.ceil(totalDocs / limit);

  //   return {
  //     docs: docs.map((r: any) => r._id),
  //     totalDocs,
  //     limit,
  //     totalPages,
  //     page,
  //     pagingCounter: skip + 1,
  //     hasPrevPage: page > 1,
  //     hasNextPage: page < totalPages,
  //     prevPage: page > 1 ? page - 1 : null,
  //     nextPage: page < totalPages ? page + 1 : null,
  //   };
  // }

  // async getLocations({
  //   search,
  //   scope = "city",
  //   page = 1,
  //   limit = 20,
  // }: {
  //   search?: string;
  //   scope?: "address" | "city" | "state" | "country";
  //   page?: number;
  //   limit?: number;
  // }) {
  //   if (!search && scope === "address") {
  //     throw new CustomError(
  //       "Search query is required when scope is address",
  //       400,
  //     );
  //   }

  //   const locationsSet = new Set<string>();

  //   const formatLocation = (
  //     address?: string,
  //     city?: string,
  //     state?: string,
  //     country?: string,
  //   ) => {
  //     let parts: (string | undefined)[] = [];
  //     if (scope === "address") {
  //       parts = [address, city, state, country];
  //     } else if (scope === "city") {
  //       parts = [city];
  //     } else if (scope === "state") {
  //       parts = [state];
  //     } else if (scope === "country") {
  //       parts = [country];
  //     }

  //     const filteredParts = parts.filter((p) => p && p.trim() !== "");
  //     return filteredParts.length > 0 ? filteredParts.join(", ") : undefined;
  //   };

  //   const addLocations = (docs: any[], isUserAddress = false) => {
  //     docs.forEach((doc) => {
  //       if (!isUserAddress && doc.location) {
  //         const locString = formatLocation(
  //           doc.location.address,
  //           doc.location.city,
  //           doc.location.state,
  //           doc.location.country,
  //         );
  //         if (locString) locationsSet.add(locString);
  //       } else if (
  //         isUserAddress &&
  //         (doc.address || doc.city || doc.state || doc.country)
  //       ) {
  //         // Fallback for UserAddress which doesn't nest in location
  //         const locString = formatLocation(
  //           doc.address,
  //           doc.city,
  //           doc.state,
  //           doc.country,
  //         );
  //         if (locString) locationsSet.add(locString);
  //       }
  //     });
  //   };

  //   let queryFilter: any = {};
  //   let addressQueryFilter: any = {};

  //   if (search) {
  //     const searchRegex = new RegExp(search, "i");
  //     queryFilter = {
  //       $or: [
  //         { "location.address": searchRegex },
  //         { "location.city": searchRegex },
  //         { "location.state": searchRegex },
  //         { "location.country": searchRegex },
  //       ],
  //     };
  //     addressQueryFilter = {
  //       $or: [
  //         { address: searchRegex },
  //         { city: searchRegex },
  //         { state: searchRegex },
  //         { country: searchRegex },
  //       ],
  //     };
  //   } else {
  //     if (scope === "city") {
  //       queryFilter = { "location.city": { $exists: true, $nin: [null, ""] } };
  //       addressQueryFilter = { city: { $exists: true, $nin: [null, ""] } };
  //     } else if (scope === "state") {
  //       queryFilter = { "location.state": { $exists: true, $nin: [null, ""] } };
  //       addressQueryFilter = { state: { $exists: true, $nin: [null, ""] } };
  //     } else if (scope === "country") {
  //       queryFilter = {
  //         "location.country": { $exists: true, $nin: [null, ""] },
  //       };
  //       addressQueryFilter = { country: { $exists: true, $nin: [null, ""] } };
  //     }
  //   }

  //   const [userAddresses, users, outlets, drivers, vendors] = await Promise.all(
  //     [
  //       UserAddress.find(addressQueryFilter)
  //         .select("address city state country")
  //         .lean(),
  //       User.find(queryFilter)
  //         .select(
  //           "location.address location.city location.state location.country",
  //         )
  //         .lean(),
  //       Outlet.find(queryFilter)
  //         .select(
  //           "location.address location.city location.state location.country",
  //         )
  //         .lean(),
  //       Driver.find(queryFilter)
  //         .select(
  //           "location.address location.city location.state location.country",
  //         )
  //         .lean(),
  //       Vendor.find(queryFilter)
  //         .select(
  //           "location.address location.city location.state location.country",
  //         )
  //         .lean(),
  //     ],
  //   );

  //   addLocations(userAddresses, true);
  //   addLocations(users);
  //   addLocations(outlets);
  //   addLocations(drivers);
  //   addLocations(vendors);

  //   const allLocations = Array.from(locationsSet);
  //   const totalDocs = allLocations.length;
  //   const totalPages = Math.ceil(totalDocs / limit);
  //   const hasNextPage = page < totalPages;
  //   const hasPrevPage = page > 1;

  //   const startIndex = (page - 1) * limit;
  //   const endIndex = startIndex + limit;
  //   const docs = allLocations.slice(startIndex, endIndex);

  //   return {
  //     docs,
  //     totalDocs,
  //     limit,
  //     totalPages,
  //     page,
  //     pagingCounter: startIndex + 1,
  //     hasPrevPage,
  //     hasNextPage,
  //     prevPage: hasPrevPage ? page - 1 : null,
  //     nextPage: hasNextPage ? page + 1 : null,
  //   };
  // }

  async broadcast(payload: BroadcastPayload) {
    const { audience, title, message, location } = payload;

    const audienceModels: Record<string, any> = {
      users: { model: User, query: { role: "customer" } },
      vendors: { model: Vendor, query: {} },
      riders: { model: Driver, query: {} },
    };

    const targetAudiences =
      audience === "all" ? Object.keys(audienceModels) : [audience];
    const tokenSet = new Set<string>();

    await Promise.all(
      targetAudiences.map(async (key) => {
        const { model, query } = audienceModels[key];

        if (location) {
          const locationParts = location
            .split(",")
            .map((p) => p.trim())
            .filter(Boolean);

          if (key === "users") {
            const addressAndConditions = locationParts.map((part) => {
              const regex = new RegExp(part, "i");
              return {
                $or: [
                  { address: regex },
                  { city: regex },
                  { state: regex },
                  { country: regex },
                ],
              };
            });

            const matchingAddresses = await UserAddress.find(
              addressAndConditions.length > 0
                ? { $and: addressAndConditions }
                : {},
            )
              .select("userId")
              .lean();
            const userIds = matchingAddresses.map((a: any) => a.userId);

            const userAndConditions = locationParts.map((part) => {
              const regex = new RegExp(part, "i");
              return {
                $or: [
                  { "location.address": regex },
                  { "location.city": regex },
                  { "location.state": regex },
                  { "location.country": regex },
                ],
              };
            });

            query.$or = [
              ...(userAndConditions.length > 0
                ? [{ $and: userAndConditions }]
                : []),
              { _id: { $in: userIds } },
            ];
          } else if (key === "vendors") {
            const vendorAndConditions = locationParts.map((part) => {
              const regex = new RegExp(part, "i");
              return {
                $or: [
                  { "location.address": regex },
                  { "location.city": regex },
                  { "location.state": regex },
                  { "location.country": regex },
                ],
              };
            });

            const matchingOutlets = await Outlet.find(
              vendorAndConditions.length > 0
                ? { $and: vendorAndConditions }
                : {},
            )
              .select("businessId")
              .lean();

            const businessIds = matchingOutlets
              .map((o: any) => o.businessId)
              .filter(Boolean);

            const matchingBusinesses = await Business.find({
              _id: { $in: businessIds },
            })
              .select("ownerId")
              .lean();

            const vendorIds = matchingBusinesses
              .map((b: any) => b.ownerId)
              .filter(Boolean);

            query.$or = [
              ...(vendorAndConditions.length > 0
                ? [{ $and: vendorAndConditions }]
                : []),
              { _id: { $in: vendorIds } },
            ];
          } else {
            const modelAndConditions = locationParts.map((part) => {
              const regex = new RegExp(part, "i");
              return {
                $or: [
                  { "location.address": regex },
                  { "location.city": regex },
                  { "location.state": regex },
                  { "location.country": regex },
                ],
              };
            });

            if (modelAndConditions.length > 0) {
              query.$and = modelAndConditions;
            }
          }
        }

        const docs = await model
          .find({
            ...query,
            deactivated: { $ne: true },
            fcmToken: { $exists: true, $nin: [null, ""] },
          })
          .select("fcmToken fullname location");

        // console.log({ docs });
        docs.forEach((doc: any) => {
          // if (doc.fcmToken)
          tokenSet.add(doc.fcmToken);
        });
      }),
    );

    const tokens = Array.from(tokenSet);

    if (location && tokens.length === 0) {
      throw new CustomError("No users found in this location", 404);
    }

    const broadcastPromises = tokens.map(async (token) => {
      await FcmService.send({
        token,
        notification: {
          title,
          body: message,
        },
      });
    });

    await Promise.allSettled(broadcastPromises);

    return {
      totalTokens: tokens.length,
    };
  }
}

const AdminAnnouncementService = new AdminAnnouncementServiceImpl();

export default AdminAnnouncementService;
