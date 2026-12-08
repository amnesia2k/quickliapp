import { Request, Response } from "express";
import ProductsService from "../../services/products/products.service";
import respond from "../../utils/respond";
import mongoose from "mongoose";

/**
 * Get all products (user-facing) with optional filters.
 * @route GET /api/v1/products
 * Query params can include: categoryId, outletId, businessId, search, tags, priceMin, priceMax, inStock, isVisible, etc.
 */
export const getProducts = async (req: Request, res: Response) => {
  // Only return products that are visible and not deleted by default
  const params = {
    ...req.query,
    isVisible: true,
    live: true,
    // isDeleted: false,
  };

  try {
    const result = await ProductsService.getProducts(params);
    respond(res, 200, "Products retrieved successfully", result.data);
  } catch (err: any) {
    respond(res, err.status || 400, err.message || "Failed to get products");
  }
};

// /**
//  * Get a single product by its id (user-facing).
//  * @route GET /api/v1/products/:productId
//  */
// export const getProductById = async (req: Request, res: Response) => {
//   const productId = req.params.productId;

//   if (!mongoose.Types.ObjectId.isValid(productId)) {
//     return respond(res, 400, "Invalid product id");
//   }

//   try {
//     // Only fetch if visible and not deleted
//     const product = await ProductsService.getProductByIdForUser(
//       new mongoose.Types.ObjectId(productId),
//       { isVisible: true, isDeleted: false }
//     );
//     if (!product) {
//       return respond(res, 404, "Product not found");
//     }
//     respond(res, 200, "Product retrieved successfully", product);
//   } catch (err: any) {
//     respond(res, err.status || 400, err.message || "Failed to get product");
//   }
// };

export const exportProducts = async (req: Request, res: Response) => {
  const { csv, filename } = await ProductsService.exportProductsAsCSV();
  res.setHeader("Content-Type", "text/csv");
  res.setHeader("Content-Disposition", `attachment; filename="${filename}"`);
  res.status(200).send(csv);
};
