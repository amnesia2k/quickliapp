import { AggregatePaginateResult, PipelineStage, Types } from "mongoose";
import Product from "../../../models/Product.model";
import { CustomError } from "../../../utils";
import { ProductService } from "../../products/products.service";
import { buildSearchFilter as buildSearchQuery } from "../../../utils/search/search.filter.util";

type ListAdminProductsParams = {
  live?: string;
  search?: Record<string, any>;
  page?: number;
  limit?: number;
};

type AdminCreateProductPayload = Parameters<ProductService["createProduct"]>[0];
type AdminProductUpdatePayload = Parameters<ProductService["updateProduct"]>[3];

class AdminProductsServiceImpl extends ProductService {
  async listAdminProducts(
    params: ListAdminProductsParams,
  ): Promise<AggregatePaginateResult<any>> {
    const { live, search = {}, page = 1, limit = 10 } = params;

    const match: Record<string, any> = {
      isDeleted: { $ne: true },
    };

    if (live === "true") {
      match.live = true;
    } else if (live === "false") {
      match.live = false;
    }

    const pipeline: PipelineStage[] = [
      { $match: match },
      ...this.buildLookups(),
    ];

    const searchFilter = buildSearchQuery(search, [
      "name",
      "businessName",
      "outletName",
      "categoryName",
    ]);

    if (searchFilter) {
      pipeline.push({ $match: searchFilter });
    }

    pipeline.push({ $sort: { createdAt: -1, _id: -1 } });

    // NO PROJECT — we return full populated documents
    const aggregation = Product.aggregate(pipeline as PipelineStage[]);
    const options = { page, limit };

    return await Product.aggregatePaginate(aggregation, options);
  }

  async getAdminProductById(productId: string) {
    if (!Types.ObjectId.isValid(productId)) {
      throw new CustomError("Product not found", 404);
    }

    const pipeline: PipelineStage[] = [
      {
        $match: {
          _id: new Types.ObjectId(productId),
          isDeleted: { $ne: true },
        },
      },
      ...this.buildLookups(),
      { $sort: { createdAt: -1, _id: -1 } },
    ];

    const [product] = await Product.aggregate(pipeline);

    if (!product) {
      throw new CustomError("Product not found", 404);
    }

    return product;
  }

  async createAdminProduct(payload: AdminCreateProductPayload) {
    const product = await this.createProduct(payload);

    let shouldSave = false;

    if (!product.live) {
      product.live = true;
      shouldSave = true;
    }

    if (product.isVisible === false) {
      product.isVisible = true;
      shouldSave = true;
    }

    if (shouldSave) {
      await product.save();
    }

    return product;
  }

  async updateAdminProduct(
    productId: string,
    payload: AdminProductUpdatePayload,
  ) {
    if (!Types.ObjectId.isValid(productId)) {
      throw new CustomError("Invalid product id", 400);
    }

    const product = await Product.findById(productId);

    if (!product || product.isDeleted) {
      throw new CustomError("Product not found", 404);
    }

    const productType = payload.productType || product.productType;

    if (productType === "fixed") {
      if (
        typeof payload.availableQuantity !== "undefined" &&
        (typeof payload.availableQuantity !== "number" ||
          payload.availableQuantity < 0)
      ) {
        throw new CustomError(
          "availableQuantity must be a non-negative number for fixed products",
          400,
        );
      }
      if (
        typeof payload.availableQuantity === "undefined" &&
        typeof product.availableQuantity !== "number"
      ) {
        throw new CustomError(
          "availableQuantity is required for fixed products",
          400,
        );
      }
    }

    if (productType === "on-demand") {
      payload.availableQuantity = undefined;
    }

    const updatableFields: (keyof AdminProductUpdatePayload)[] = [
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
      if (field in payload) {
        const val = (payload as any)[field];
        if (field === "isVisible" && typeof val === "string") {
          (product as any)[field] = val === "true";
        } else {
          (product as any)[field] = val;
        }
      }
    }

    await product.save();

    return this.getAdminProductById(productId);
  }

  async approveAdminProduct(productId: string) {
    if (!Types.ObjectId.isValid(productId)) {
      throw new CustomError("Invalid product id", 400);
    }

    const product = await Product.findById(productId);

    if (!product || product.isDeleted) {
      throw new CustomError("Product not found", 404);
    }

    if (!product.live) {
      product.live = true;
      await product.save();
    }

    return this.getAdminProductById(productId);
  }

  async publishAdminProduct(productId: string) {
    if (!Types.ObjectId.isValid(productId)) {
      throw new CustomError("Invalid product id", 400);
    }

    const product = await Product.findById(productId);

    if (!product || product.isDeleted) {
      throw new CustomError("Product not found", 404);
    }

    if (product.live) {
      throw new CustomError("Product is already published", 400);
    }

    if (!product.live) {
      product.live = true;
      await product.save();
    }

    return this.getAdminProductById(productId);
  }

  async unpublishAdminProduct(productId: string) {
    if (!Types.ObjectId.isValid(productId)) {
      throw new CustomError("Invalid product id", 400);
    }

    const product = await Product.findById(productId);

    if (!product || product.isDeleted) {
      throw new CustomError("Product not found", 404);
    }

    if (!product.live) {
      throw new CustomError("Product is not published", 400);
    }

    if (product.live) {
      product.live = false;
      await product.save();
    }

    return this.getAdminProductById(productId);
  }

  private buildLookups(): PipelineStage[] {
    return [
      {
        $lookup: {
          from: "businesses",
          localField: "businessId",
          foreignField: "_id",
          as: "business",
        },
      },
      {
        $unwind: {
          path: "$business",
          preserveNullAndEmptyArrays: true,
        },
      },
      {
        $lookup: {
          from: "outlets",
          localField: "outletId",
          foreignField: "_id",
          as: "outlet",
        },
      },
      {
        $unwind: {
          path: "$outlet",
          preserveNullAndEmptyArrays: true,
        },
      },
      {
        $lookup: {
          from: "categories",
          localField: "categoryId",
          foreignField: "_id",
          as: "category",
        },
      },
      {
        $unwind: {
          path: "$category",
          preserveNullAndEmptyArrays: true,
        },
      },
      {
        $addFields: {
          businessName: "$business.name",
          outletName: "$outlet.name",
          categoryName: "$category.name",
        },
      },
    ];
  }
}

const AdminProductsService = new AdminProductsServiceImpl();
export default AdminProductsService;
