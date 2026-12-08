import { Request, Response } from "express";
import cartService from "../../services/cart/cart.service";
import respond from "../../utils/respond";
import mongoose from "mongoose";
import logger from "../../utils/logger/logger.util";

/**
 * Get active cart for a user and outlet (user-facing)
 * @route GET /api/v1/user/cart/outlets/:outletId/active
 */
export const getActiveCart = async (req: Request, res: Response) => {
  const userId = req.user._id;
  const outletId = req.params.outletId as string;
  const cart = await cartService.getActiveCart(userId, outletId);
  respond(res, 200, "Cart fetched successfully.", cart);
};

/**
 * Get all active carts for a user (user-facing)
 * @route GET /api/v1/user/cart/all
 */
export const getAllCarts = async (req: Request, res: Response) => {
  const userId = req.user._id;
  const carts = await cartService.getAllCarts(userId);
  respond(res, 200, "Carts fetched successfully.", carts);
};

/**
 * Add item to cart (user-facing)
 * @route POST /api/v1/user/cart
 */
export const addToCart = async (req: Request, res: Response) => {
  const userId = req.user._id;
  const data = {
    ...req.body,
    userId,
  };
  const cart = await cartService.addToCart(data);
  respond(res, 201, "Item added to cart successfully.", cart);
};

/**
 * Update a cart item (user-facing)
 * @route PATCH /api/v1/user/cart/:cartId/:itemId
 */
export const updateCartItem = async (req: Request, res: Response) => {
  const userId = req.user._id;
  const { cartId, itemId } = req.params;
  const cart = await cartService.updateCartItem(
    userId,
    cartId,
    itemId,
    req.body,
  );
  respond(res, 200, "Cart item updated successfully.", cart);
};

/**
 * Remove an item from cart (user-facing)
 * @route DELETE /api/v1/user/cart/:cartId/:itemId
 */
export const removeCartItem = async (req: Request, res: Response) => {
  const userId = req.user._id;
  const { cartId, itemId } = req.params;
  const cart = await cartService.removeItem(userId, cartId, itemId);
  respond(res, 200, "Item removed from cart successfully.", cart);
};

/**
 * Clear cart (delete cart completely) (user-facing)
 * @route DELETE /api/v1/user/cart
 */
export const clearCart = async (req: Request, res: Response) => {
  const userId = req.user._id;
  // const outletId = req.body.outletId || req.query.outletId;
  const deleted = await cartService.clearCartAll(userId);
  respond(res, 200, "Cart cleared successfully.", { deleted });
};

/**
 * Checkout cart (user-facing)
 * @route POST /api/v1/user/cart/checkout
 */
export const checkoutCart = async (req: Request, res: Response) => {
  const userId = req.user._id;
  const result = await cartService.checkout(userId, req.body);
  respond(res, 200, "Checkout initiated successfully.", result);
};

/**
 * Get a price estimate for the user's current cart(s)
 * @route POST /api/v1/user/cart/estimate
 */
export const getCartEstimate = async (req: Request, res: Response) => {
  const userId = req.user._id;

  const estimate = await cartService.getEstimate(userId, req.body);
  respond(res, 200, "Estimate retrieved successfully.", estimate);
};
