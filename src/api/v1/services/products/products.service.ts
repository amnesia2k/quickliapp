import Product, { IProduct, ProductType } from "../../models/Product.model";
import { ObjectId } from "mongoose";
import { Parser } from "json2csv";
import moment from "moment";
import ENV from "../../constants/env.constant";
import { CustomError } from "../../utils";
import Business from "../../models/Business.model";
import Outlet from "../../models/Outlet.model";
/**
 * Get all products for a business with advanced filtering, population, and pagination.
 * Supports filtering by category, outlet location (lat/lng), businessCategory, and more.
 */
import type { PipelineStage } from "mongoose";
import { IObjectId, PaginatedResult } from "@/api/v1/utils/types/index"; // adjust import as needed
import mongoose from "mongoose";

type CreateProductDTO = {
  businessId: ObjectId;
  outletId: ObjectId;
  name: string;
  categoryId: ObjectId;
  price: number;
  currency?: string;
  productType: ProductType;
  availableQuantity?: number;
  inStock?: boolean;
  isVisible?: boolean;
  description?: string;
  tags?: string[];
  images?: string[];
  variants?: IProduct["variants"];
  options?: IProduct["options"];
  unitOfMeasure?: string; // not in model, but can be in description/tags
};

type UpdateProductDTO = Partial<
  Omit<CreateProductDTO, "businessId" | "categoryId" | "outletId">
> & {
  name?: string;
  price?: number;
  productType?: ProductType;
  availableQuantity?: number;
  inStock?: boolean;
  isVisible?: boolean;
  description?: string;
  tags?: string[];
  images?: string[];
  variants?: IProduct["variants"];
  options?: IProduct["options"];
  categoryId: ObjectId;
};

interface GetProductsDto {
  businessId?: ObjectId | string;
  categoryId?: ObjectId | string;
  outletId?: ObjectId | string;
  outletLat?: number;
  outletLng?: number;
  outletRadiusKm?: number;
  businessCategory?: string;
  inStock?: boolean;
  isVisible?: boolean;
  page?: number;
  limit?: number;
  sort?: any;
  search?: string;
  [key: string]: any;
}

export class ProductService {
  /**
   * Create a new product for a business
   */
  async createProduct(data: CreateProductDTO): Promise<IProduct> {
    // Validation
    if (
      !data.name ||
      !data.categoryId ||
      !data.businessId ||
      !data.outletId ||
      !data.price ||
      !data.productType
    ) {
      throw new CustomError("Missing required fields", 400);
    }

    if (data.productType === "fixed") {
      if (
        typeof data.availableQuantity !== "number" ||
        data.availableQuantity < 0
      ) {
        throw new CustomError(
          "availableQuantity is required for fixed products",
          400,
        );
      }
    }

    // If on-demand, ignore availableQuantity
    if (data.productType === "on-demand") {
      delete data.availableQuantity;
    }

    const product = await Product.create({
      businessId: data.businessId,
      outletId: data.outletId,
      name: data.name,
      categoryId: data.categoryId,
      price: data.price,
      currency: data.currency || "NGN",
      productType: data.productType,
      availableQuantity:
        data.productType === "fixed" ? data.availableQuantity : undefined,
      inStock: typeof data.inStock === "boolean" ? data.inStock : true,
      isVisible: typeof data.isVisible === "boolean" ? data.isVisible : true,
      description: data.description,
      tags: data.tags || [],
      images: data.images || [],
      variants: data.variants || [],
      options: data.options || [],
    });

    // Update the business and outlet to signify they now have products
    await Business.updateOne(
      { _id: data.businessId },
      { $set: { hasProducts: true } },
    );
    await Outlet.updateOne(
      { _id: data.outletId },
      { $set: { hasProducts: true } },
    );

    return product;
  }

  /**
   * Get a product by its id and businessId
   */
  async getProductById(productId: IObjectId): Promise<IProduct | null> {
    return Product.findOne({ _id: productId });
  }

  async getOutletProductById(
    businessId: IObjectId,
    outletId: IObjectId,
    productId: IObjectId,
  ): Promise<IProduct | null> {
    return Product.findOne({ _id: productId, businessId, outletId });
  }

  // {
  //   businessId: "60f7c2b8e1b1c8a1b4d5e6f7",
  //   categoryId: "60f7c2b8e1b1c8a1b4d5e6f8",
  //   outletId: "60f7c2b8e1b1c8a1b4d5e6f9",
  //   outletLat: 6.5244,
  //   outletLng: 3.3792,
  //   outletRadiusKm: 10,
  //   businessCategory: "restaurant",
  //   inStock: true,
  //   isVisible: true,
  //   page: 1,
  //   limit: 20,
  //   sort: { price: 1 }, // ascending price
  // };
  public async getProducts(params: GetProductsDto) {
    const filterStages = this.buildProductFilterStages(params);

    const options: any = {
      sort: params.sort || { createdAt: -1 },
      page: params.page ?? 1,
    };

    if (params.limit) {
      options.limit = params.limit;
    } else {
      options.pagination = false;
    }

    const aggregationPipeline = Product.aggregate(filterStages);
    const paginatedResults = await Product.aggregatePaginate(
      aggregationPipeline,
      options,
    );

    return {
      status: "success",
      data: paginatedResults as PaginatedResult<IProduct>,
    };
  }

  /**
   * Build aggregation pipeline stages for advanced product filtering and population.
   */
  private buildProductFilterStages(query: GetProductsDto): PipelineStage[] {
    const filterStages: PipelineStage[] = [
      {
        $match: {
          ...(typeof query.isVisible !== "undefined"
            ? { isVisible: query.isVisible }
            : {}),
          // isDeleted: false,
          // live: true // admin approval
          ...(typeof query.live !== "undefined" ? { live: query.live } : {}),
        },
      },
    ];

    // // If outletLat and outletLng are specified, use $geoNear as the first pipeline stage
    // if (query.outletLat && query.outletLng) {
    //   const outletRadiusKm = query.outletRadiusKm || 5;
    //   filterStages = [
    //     {
    //       $geoNear: {
    //         near: {
    //           type: "Point",
    //           coordinates: [Number(query.outletLng), Number(query.outletLat)],
    //         },
    //         distanceField: "distance", // This adds the calculated distance to each document
    //         maxDistance: outletRadiusKm * 1000, // Convert km to meters
    //         spherical: true,
    //         // query could be added here for additional filtering, e.g.,
    //         query: { isVisible: true },
    //       },
    //     },
    //     // ...filterStages, // Preserve existing stages like $match isVisible
    //   ];
    // }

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

    // Filter by categoryId
    if (query.categoryId) {
      filterStages.push({
        $match: {
          categoryId:
            typeof query.categoryId === "string"
              ? new mongoose.Types.ObjectId(query.categoryId)
              : query.categoryId,
        },
      });
    }

    // Filter by outletId
    if (query.outletId) {
      filterStages.push({
        $match: {
          outletId:
            typeof query.outletId === "string"
              ? new mongoose.Types.ObjectId(query.outletId)
              : query.outletId,
        },
      });
    }

    // Filter by inStock
    if (typeof query.inStock === "boolean") {
      filterStages.push({
        $match: { inStock: query.inStock },
      });
    }

    // Lookup and populate outlet details
    filterStages.push({
      $lookup: {
        from: "categories",
        localField: "categoryId",
        foreignField: "_id",
        as: "category",
      },
    });
    filterStages.push({
      $unwind: {
        path: "$category",
        preserveNullAndEmptyArrays: true,
      },
    });

    // Filter by search (matches name or description, case-insensitive "i" flag)
    if (typeof query.search === "string" && query.search.trim()) {
      const searchRegex = new RegExp(query.search.trim(), "i");
      filterStages.push({
        $match: {
          $or: [
            { name: { $regex: searchRegex } },
            { description: { $regex: searchRegex } },
          ],
        },
      });
    }
    // if (typeof query.isVisible === "boolean") {
    //   filterStages.push({
    //     $match: { isVisible: query.isVisible },
    //   });
    // }

    // Lookup and populate outlet details
    filterStages.push({
      $lookup: {
        from: "outlets",
        localField: "outletId",
        foreignField: "_id",
        as: "outlet",
      },
    });
    filterStages.push({
      $unwind: {
        path: "$outlet",
        preserveNullAndEmptyArrays: true,
      },
    });

    // // Filter by outlet location (lat/lng + radius in km)
    // if (
    //   typeof query.outletLat === "number" &&
    //   typeof query.outletLng === "number" &&
    //   typeof query.outletRadiusKm === "number"
    // ) {
    //   // Use $geoWithin with a sphere for geospatial filtering
    //   filterStages.push({
    //     $match: {
    //       "outlet.location": {
    //         // geoLocation: {

    //         $near: {
    //           $geometry: {
    //             type: "Point",
    //             coordinates: [query.outletLng, query.outletLat],
    //           },
    //           $maxDistance: query.outletRadiusKm * 1000, // convert km → meters
    //         },

    //         // },
    //         // $geoWithin: {
    //         //   $centerSphere: [
    //         //     [query.outletLng, query.outletLat],
    //         //     query.outletRadiusKm / 6378.1, // Earth's radius in km
    //         //   ],
    //         // },
    //       },
    //     },
    //   });
    // }

    // // Lookup and populate business details
    // filterStages.push({
    //   $lookup: {
    //     from: "businesses",
    //     localField: "businessId",
    //     foreignField: "_id",
    //     as: "business",
    //   },
    // });
    // filterStages.push({
    //   $unwind: {
    //     path: "$business",
    //     preserveNullAndEmptyArrays: true,
    //   },
    // });

    // Filter by businessCategory
    // if (query.businessCategory) {
    //   filterStages.push({
    //     $match: { "business.businessCategory": query.businessCategory },
    //   });
    // }

    // Project to clean up output (remove sensitive/unneeded fields)
    filterStages.push({
      $project: {
        __v: 0,
        "business.__v": 0,
        "outlet.__v": 0,
        "outlet.businessId": 0,
        // additional
        "outlet.wallet": 0,
        "outlet.onboardingFeePaid": 0,
        "outlet.geoLocation": 0,
        //
        // "outlet._id": 0,
        "category.businessId": 0,
        "category.outletId": 0,

        // "business.documents": 0,
        // "business.bankInfo": 0,
        // "business.identityVerification": 0,
        // "business.verification": 0,
        // "business.wallet": 0,
        // "business.ownerId": 0,
        // "business.location": 0,
        // "outlet.openingHours": 0,
        // "outlet.location": 1, // keep location for reference
      },
    });

    return filterStages;
  }

  /**
   * Update a product by its id and businessId
   */
  async updateProduct(
    businessId: IObjectId,
    outletId: IObjectId,
    productId: IObjectId,
    data: UpdateProductDTO,
  ): Promise<IProduct | null> {
    // Fetch current product
    const product = await Product.findOne({
      _id: productId,
      businessId,
      outletId,
    });
    if (!product) {
      throw new CustomError("Product not found", 404);
    }

    // If productType is being updated, validate accordingly
    const productType = data.productType || product.productType;

    if (productType === "fixed") {
      if (
        typeof data.availableQuantity !== "undefined" &&
        (typeof data.availableQuantity !== "number" ||
          data.availableQuantity < 0)
      ) {
        throw new CustomError(
          "availableQuantity must be a non-negative number for fixed products",
          400,
        );
      }
      if (
        typeof data.availableQuantity === "undefined" &&
        typeof product.availableQuantity !== "number"
      ) {
        throw new CustomError(
          "availableQuantity is required for fixed products",
          400,
        );
      }
    }

    // If on-demand, ignore availableQuantity
    if (productType === "on-demand") {
      data.availableQuantity = undefined;
    }

    // Only allow updatable fields
    const updatableFields: (keyof UpdateProductDTO)[] = [
      "name",
      "price",
      "productType",
      "availableQuantity",
      "inStock",
      "isVisible",
      "description",
      "tags",
      "images",
      "variants",
      "options",
      "categoryId",
    ];

    for (const field of updatableFields) {
      if (field in data) {
        (product as any)[field] = (data as any)[field];
      }
    }

    await product.save();
    return product;
  }

  /**
   * Delete a product by its id and businessId
   */
  async deleteProduct(
    businessId: IObjectId,
    outletId: IObjectId,
    productId: IObjectId,
  ): Promise<IProduct | null> {
    return Product.findOneAndDelete({ _id: productId, businessId, outletId });
  }

  /**
   * Decrease availableQuantity for a fixed product by a count.
   * Returns the updated product or null.
   */
  async decrementProductAvailableQuantitySilent(
    productId: ObjectId,
    count: number = 1,
  ): Promise<IProduct | null> {
    // Only decrement availableQuantity for 'fixed' products and cannot go below 0
    return Product.findOneAndUpdate(
      {
        _id: productId,
        productType: "fixed",
        availableQuantity: { $gte: count },
      },
      { $inc: { availableQuantity: -count } },
    );
  }

  async exportProductsAsCSV() {
    const Product =
      (this.constructor as any).Model || mongoose.model("Product");
    // Fetch all products and populate business and outlet info
    const products = await Product.find({ isDeleted: { $ne: true } })
      .populate("businessId", "name email phone")
      .populate("outletId", "name email phone")
      .lean();

    if (!products || products.length === 0) {
      return {
        csv: "",
        filename: "products.csv",
      };
    }

    const fields = [
      { label: "Product Id", value: "_id" },
      { label: "Product Name", value: "name" },
      { label: "Price", value: "price" },
      { label: "Currency", value: "currency" },
      {
        label: "Business Name",
        value: (row: any) => row.businessId?.name ?? "",
      },
      { label: "Outlet Name", value: (row: any) => row.outletId?.name ?? "" },
      { label: "Product Type", value: "productType" },
      { label: "In Stock", value: "inStock" },
      { label: "Live", value: "live" },
      { label: "Is Visible", value: "isVisible" },
      { label: "Description", value: "description" },
      {
        label: "Created At",
        value: (row: any) =>
          row.createdAt ? moment(row.createdAt).toISOString() : "",
      },
    ];

    try {
      const parser = new Parser({ fields: fields.map((f) => f.label) });
      const mapped = products.map((row: any) => {
        const out: Record<string, any> = {};
        for (const field of fields) {
          let val =
            typeof field.value === "function"
              ? field.value(row)
              : (row as any)[field.value];
          if (val === null || typeof val === "undefined") val = "";
          out[field.label] = val;
        }
        return out;
      });
      const csv = parser.parse(mapped);
      return {
        csv,
        filename: `products_${ENV.NODE_ENV}_${moment().format("YYYYMMDD_HHmmss")}.csv`,
      };
    } catch (err) {
      throw new CustomError("Failed to export products as CSV", 500);
    }
  }
}

const productService = new ProductService();
export default productService;
