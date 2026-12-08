import { Request, Response } from "express";
import ProductsService from "../../services/products/products.service";
import respond from "../../utils/respond";
import mongoose from "mongoose";

/**
 * Create a new product for a business outlet.
 * @route POST /api/v1/business/:businessId/outlets/:outletId/products
 */
export const createProduct = async (req: Request, res: Response) => {
  const businessId = new mongoose.Types.ObjectId(req.params.businessId);
  const outletId = new mongoose.Types.ObjectId(req.params.outletId);
  const data = {
    ...req.body,
    businessId,
    outletId,
  };
  const product = await ProductsService.createProduct(data);
  respond(res, 201, "Product created successfully", product);
};

/**
 * Get all products for a business outlet (with optional filters).
 * @route GET /api/v1/business/:businessId/outlets/:outletId/products
 */
export const getProducts = async (req: Request, res: Response) => {
  const businessId = req.params.businessId;
  const outletId = req.params.outletId;
  const params = {
    ...req.query,
    businessId,
    outletId,
  };
  const result = await ProductsService.getProducts(params);
  respond(res, 200, "Products retrieved successfully", result.data);
};

/**
 * Get a single product by its id for a business outlet.
 * @route GET /api/v1/business/:businessId/outlets/:outletId/products/:productId
 */
export const getProductById = async (req: Request, res: Response) => {
  const businessId = new mongoose.Types.ObjectId(req.params.businessId);
  const productId = new mongoose.Types.ObjectId(req.params.productId);
  const outletId = new mongoose.Types.ObjectId(req.params.outletId);
  const product = await ProductsService.getOutletProductById(
    businessId,
    outletId,
    productId,
  );
  if (!product) {
    return respond(res, 404, "Product not found");
  }
  respond(res, 200, "Product retrieved successfully", product);
};

/**
 * Update a product for a business outlet.
 * @route PUT /api/v1/business/:businessId/outlets/:outletId/products/:productId
 */
export const updateProduct = async (req: Request, res: Response) => {
  const businessId = new mongoose.Types.ObjectId(req.params.businessId);
  const productId = new mongoose.Types.ObjectId(req.params.productId);
  const outletId = new mongoose.Types.ObjectId(req.params.outletId);

  const updateData = { ...req.body };

  delete updateData.businessId;
  delete updateData.outletId;

  const updatedProduct = await ProductsService.updateProduct(
    businessId,
    outletId,
    productId,
    updateData,
  );
  if (!updatedProduct) {
    return respond(res, 404, "Product not found");
  }
  respond(res, 200, "Product updated successfully", updatedProduct);
};

/**
 * Delete a product for a business outlet.
 * @route DELETE /api/v1/business/:businessId/outlets/:outletId/products/:productId
 */
export const deleteProduct = async (req: Request, res: Response) => {
  const businessId = new mongoose.Types.ObjectId(req.params.businessId);
  const productId = new mongoose.Types.ObjectId(req.params.productId);
  const outletId = new mongoose.Types.ObjectId(req.params.outletId);

  const deleted = await ProductsService.deleteProduct(
    businessId,
    outletId,
    productId,
  );
  if (!deleted) {
    return respond(res, 404, "Product not found or already deleted");
  }
  respond(res, 200, "Product deleted successfully", deleted);
};
