import { Request, Response } from "express";
import ProductsService from "../../services/products/products.service";
import respond from "../../utils/respond";
import mongoose from "mongoose";

/**
 * Create a new product for the current staff's outlet.
 * Staff can only create products for their own outlet.
 * @route POST /api/v1/staff/products
 */
export const createMyOutletProduct = async (req: Request, res: Response) => {
  const businessId = req.user.businessId;
  const outletId = req.user.outletId;

  if (!outletId) {
    return respond(res, 403, "You are not assigned to any outlet");
  }

  const data = {
    ...req.body,
    businessId,
    outletId,
  };

  try {
    const product = await ProductsService.createProduct(data);
    respond(res, 201, "Product created successfully", product);
  } catch (err: any) {
    respond(res, err.status || 400, err.message || "Failed to create product");
  }
};

/**
 * Get all products for the current staff's outlet (with optional filters).
 * Staff can only view products for their own outlet.
 * @route GET /api/v1/staff/products
 */
export const getMyOutletProducts = async (req: Request, res: Response) => {
  const businessId = req.user.businessId;
  const outletId = req.user.outletId;

  if (!outletId) {
    return respond(res, 403, "You are not assigned to any outlet");
  }

  const params = {
    ...req.query,
    businessId,
    outletId,
  };

  try {
    const result = await ProductsService.getProducts(params);
    respond(res, 200, "Products retrieved successfully", result.data);
  } catch (err: any) {
    respond(res, err.status || 400, err.message || "Failed to get products");
  }
};

/**
 * Get a single product by its id for the current staff's outlet.
 * Staff can only view products for their own outlet.
 * @route GET /api/v1/staff/products/:productId
 */
export const getMyOutletProductById = async (req: Request, res: Response) => {
  const businessId = req.user.businessId;
  const outletId = req.user.outletId;
  const productId = req.params.productId;

  if (!outletId) {
    return respond(res, 403, "You are not assigned to any outlet");
  }

  try {
    const product = await ProductsService.getOutletProductById(
      businessId,
      outletId,
      new mongoose.Types.ObjectId(productId),
    );
    if (!product) {
      return respond(res, 404, "Product not found");
    }
    respond(res, 200, "Product retrieved successfully", product);
  } catch (err: any) {
    respond(res, err.status || 400, err.message || "Failed to get product");
  }
};

/**
 * Update a product for the current staff's outlet.
 * Staff can only update products for their own outlet.
 * @route PUT /api/v1/staff/products/:productId
 */
export const updateMyOutletProduct = async (req: Request, res: Response) => {
  const businessId = req.user.businessId;
  const outletId = req.user.outletId;
  const productId = req.params.productId;

  if (!outletId) {
    return respond(res, 403, "You are not assigned to any outlet");
  }

  const updateData = { ...req.body };
  delete updateData.businessId;
  delete updateData.outletId;

  try {
    const updatedProduct = await ProductsService.updateProduct(
      businessId,
      outletId,
      new mongoose.Types.ObjectId(productId),
      updateData,
    );
    if (!updatedProduct) {
      return respond(res, 404, "Product not found");
    }
    respond(res, 200, "Product updated successfully", updatedProduct);
  } catch (err: any) {
    respond(res, err.status || 400, err.message || "Failed to update product");
  }
};

/**
 * Delete a product for the current staff's outlet.
 * Staff can only delete products for their own outlet.
 * @route DELETE /api/v1/staff/products/:productId
 */
export const deleteMyOutletProduct = async (req: Request, res: Response) => {
  const businessId = req.user.businessId;
  const outletId = req.user.outletId;
  const productId = req.params.productId;

  if (!outletId) {
    return respond(res, 403, "You are not assigned to any outlet");
  }

  try {
    const deleted = await ProductsService.deleteProduct(
      businessId,
      outletId,
      new mongoose.Types.ObjectId(productId),
    );
    if (!deleted) {
      return respond(res, 404, "Product not found or already deleted");
    }
    respond(res, 200, "Product deleted successfully", deleted);
  } catch (err: any) {
    respond(res, err.status || 400, err.message || "Failed to delete product");
  }
};
