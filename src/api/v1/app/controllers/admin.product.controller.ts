import { Request, Response } from "express";
import AdminProductsService from "../../services/admin/products/admin.products.service";
import respond from "../../utils/respond";

export const createAdminProduct = async (req: Request, res: Response) => {
  const product = await AdminProductsService.createAdminProduct(req.body);
  respond(res, 201, "Product created successfully", product);
};

export const listAdminProducts = async (req: Request, res: Response) => {
  const live = typeof req.query.live === "string" ? req.query.live : undefined;

  const page = req.query.page ? parseInt(req.query.page as string, 10) : 1;
  const limit = req.query.limit ? parseInt(req.query.limit as string, 10) : 10;

  const data = await AdminProductsService.listAdminProducts({
    live,
    search: req.query,
    page,
    limit,
  });

  respond(res, 200, "Products retrieved successfully", data);
};

export const getAdminProductById = async (req: Request, res: Response) => {
  const productId = req.params.productId;
  const product = await AdminProductsService.getAdminProductById(productId);
  respond(res, 200, "Product retrieved successfully", product);
};

export const updateAdminProduct = async (req: Request, res: Response) => {
  const productId = req.params.productId;
  const product = await AdminProductsService.updateAdminProduct(
    productId,
    req.body,
  );
  respond(res, 200, "Product updated successfully", product);
};

export const approveAdminProduct = async (req: Request, res: Response) => {
  const productId = req.params.productId;
  const product = await AdminProductsService.approveAdminProduct(productId);
  respond(res, 200, "Product approved successfully", product);
};

export const publishAdminProduct = async (req: Request, res: Response) => {
  const productId = req.params.productId;
  const product = await AdminProductsService.publishAdminProduct(productId);
  respond(res, 200, "Product published successfully", product);
};

export const unpublishAdminProduct = async (req: Request, res: Response) => {
  const productId = req.params.productId;
  const product = await AdminProductsService.unpublishAdminProduct(productId);
  respond(res, 200, "Product unpublished successfully", product);
};
