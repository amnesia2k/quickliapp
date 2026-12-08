import { Router } from "express";

import {
  getActiveCart,
  getAllCarts,
  addToCart,
  updateCartItem,
  removeCartItem,
  clearCart,
  checkoutCart,
  getCartEstimate,
} from "../controllers/user.cart.controller";

import {
  validateGetActiveCart,
  validateAddToCart,
  validateUpdateCartItem,
  validateRemoveCartItem,
  validateClearCart,
  validateCheckoutCart,
  validateCheckoutEstimate,
} from "../../utils/validators/user.cart.validator";
import logger from "../../utils/logger/logger.util";
import ENV from "../../constants/env.constant";

const router = Router();

// Get active cart for a user and outlet (user-facing)
router.get("/outlets/:outletId", validateGetActiveCart, getActiveCart);

// Get all active carts for a user (user-facing)
router.get("/all", getAllCarts);

// Checkout cart (user-facing)
router.post("/checkout", validateCheckoutCart, checkoutCart);
router.post("/checkout/estimate", validateCheckoutEstimate, getCartEstimate);

if (ENV.NODE_ENV == "development") {
  router.use("/", (req, res, next) => {
    const originalSend = res.send;
    res.send = function (body) {
      logger.info(req.method, req.path, req.params);
      logger.info("query", req.query);
      logger.info("payload", req.body);
      logger.info("response", body);
      return originalSend.call(this, body);
    };
    next();
  });
}

// Add item to cart (user-facing)
router.post("/", validateAddToCart, addToCart);

// Update a cart item (user-facing)
router.patch("/:cartId/:itemId", validateUpdateCartItem, updateCartItem);

// Remove an item from cart (user-facing)
router.delete("/:cartId/:itemId", validateRemoveCartItem, removeCartItem);

// Clear cart (delete cart completely) (user-facing)
router.delete("/", validateClearCart, clearCart);

export default router;
