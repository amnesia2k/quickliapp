import Cart, { ICart, CartItem } from "@/api/v1/models/Cart.model";
import { BaseServiceModel } from "../../utils/base";
import PaystackService, {
  PAYSTACK_CUSTOMER_ON_BEHALF_EMAIL,
} from "../paystack/paystack.service";
import UserService from "../users/user.service";
import { CustomError, getReference } from "../../utils";
import UserWalletService from "../users/userwallet.service";
import Transaction, { ITransaction } from "../../models/Transactions.model";
import Product, { IProduct } from "../../models/Product.model";
import { PaymentEvents } from "../../constants/payments.constant";
import OrderService from "../order/order.service";
import mongoose, { ObjectId } from "mongoose";
import { IUser } from "../../models/User.model";
import CardService from "../card/card.service";
import { isDev, isProd } from "../../constants";
import EstimateService, {
  EstimateResponse,
} from "../estimate/estimate.service";
import Checkout from "../../models/Checkout.model";
import SettingsService from "../settings/settings.service";
import logger from "../../utils/logger/logger.util";
import { ActivatedCoupon } from "../../models/ActivatedCoupon.model";

/**
 * DTO for adding an item to cart
 */
export interface AddToCartDto {
  userId: ICart["userId"];
  productId: CartItem["productId"];
  // outletId: ICart["outletId"];
  // name: string;
  // slug?: string;
  // categoryId: CartItem["categoryId"];
  // images: string[];
  // price: number;
  // currency: string;
  // discount?: number;
  // productType: CartItem["productType"];
  quantity: number;
  variants?: CartItem["variants"];
  options?: CartItem["options"];
}

/**
 * DTO for updating cart item quantity
 */
export interface UpdateCartItemDto {
  quantity?: number;
  variants?: CartItem["variants"];
  options?: CartItem["options"];
}

export interface ICartExtended extends ICart {
  orderId: string;
}

/**
 * Cart Service
 */
class CartService extends BaseServiceModel<ICart> {
  static Model = Cart;

  /**
   * Add item to cart (scoped by user + outlet)
   */
  async addToCart(data: AddToCartDto): Promise<ICart> {
    const product = await Product.findById(data.productId);
    if (!product) throw new CustomError("Product Not found!", 404);

    let cart = await Cart.findOne({
      userId: data.userId,
      outletId: product.outletId,
      isActive: true,
    });

    if (!cart) {
      cart = await Cart.create({
        userId: data.userId,
        outletId: product.outletId,
        items: [],
        total: 0,
      });
    }

    const newData = this.mapCartItemData(product, data);

    // check if item already exists (match product + variants + options for uniqueness)
    const existingItem = cart.items.find(
      (item) =>
        item.productId.toString() === data.productId.toString() &&
        JSON.stringify(item.variants) === JSON.stringify(data.variants) &&
        JSON.stringify(item.options) === JSON.stringify(data.options),
    );

    // Optimized: Calculate subtotal as (base price + variants/options) * quantity, then apply flat discount after full price

    if (existingItem) {
      existingItem.quantity += data.quantity;

      // Calculate subtotal using unified function that handles variant price logic
      existingItem.subtotal = this.calculateCartItemSubtotal(
        product,
        existingItem,
      );
    } else {
      // const basePrice = newData.price;
      // const variantsOptionsTotal = this.calculateVariantsOptionsTotal(
      //   newData.variants,
      //   newData.options,
      // );
      // const fullPrice = (basePrice + variantsOptionsTotal) * data.quantity;
      // const discount = newData.discount || 0;
      const subtotal = this.calculateCartItemSubtotal(product, newData);

      cart.items.push({
        ...newData,
        subtotal,
      });
    }

    // recalc total
    cart.total = cart.items.reduce((acc, item) => acc + item.subtotal, 0);

    await cart.save();
    return cart;
  }

  /**
   * Calculate the subtotal for a cart item, including base price, variants, options, quantity, and discount.
   */
  private calculateCartItemSubtotal(product, cartItem) {
    const basePrice = product.price || 0;
    const { variantsTotal, optionsTotal } = this.calculateVariantsOptionsTotal(
      cartItem.variants,
      cartItem.options,
    );

    const preBase =
      (cartItem.variants || []).length > 0 ? variantsTotal : basePrice;
    const fullPrice = (preBase + optionsTotal) * cartItem.quantity;
    const discount = cartItem.discount || 0;
    return fullPrice - discount;
  }

  /**
   * Separately calculate the total price for variants and options.
   * Returns an object: { variantsTotal, optionsTotal }
   */
  private calculateVariantsOptionsTotal(variants, options) {
    let variantsTotal = 0;
    let optionsTotal = 0;

    if (variants && Array.isArray(variants)) {
      for (const group of variants) {
        if (group.items && Array.isArray(group.items)) {
          for (const item of group.items) {
            variantsTotal += (item.price || 0) * (item.quantity || 1);
          }
        }
      }
    }

    if (options && Array.isArray(options)) {
      for (const group of options) {
        if (group.items && Array.isArray(group.items)) {
          for (const item of group.items) {
            optionsTotal += (item.price || 0) * (item.quantity || 1);
          }
        }
      }
    }

    return { variantsTotal, optionsTotal };
  }

  private mapCartItemData(product: IProduct, data: AddToCartDto) {
    // Helper to map group items with correct prices from product definition

    return {
      name: product.name,
      slug: product.slug,
      categoryId: product.categoryId,
      images: product.images,
      price: product.price,
      currency: product.currency,
      discount: product.discount,
      productType: product.productType,
      ...data,
      // Overwrite variants/options prices from product to prevent tampering
      variants: this.mapOptionGroups(data.variants, product.variants),
      options: this.mapOptionGroups(data.options, product.options),
    };
  }

  private mapOptionGroups(
    inputGroups: CartItem["variants"] | CartItem["options"] | undefined,
    productGroups: any[] | undefined,
  ) {
    if (!inputGroups) return undefined;

    // Build a map for quick lookup by group name and item name
    const groupMap = Object.fromEntries(
      (productGroups || []).map((g) => [
        g.name,
        {
          _id: g._id?.toString?.() ?? g.id ?? undefined,
          items: Object.fromEntries(
            (g.items || []).map((i) => [
              i.name,
              {
                price: i.price ?? 0,
                _id: i._id?.toString?.() ?? i.id ?? undefined,
              },
            ]),
          ),
        },
      ]),
    );

    return inputGroups.map((group) => {
      const productGroup = groupMap[group.name];
      return {
        ...group,
        id: productGroup?._id, // set id from product group _id
        items: group.items.map((item) => {
          const productItem = productGroup?.items?.[item.name];
          return {
            ...item,
            id: productItem?._id, // set id from product item _id
            price: productItem?.price ?? 0,
          };
        }),
      };
    });
  }

  /**
   * Update a cart item
   */
  async updateCartItem(
    userId: string,
    cartId: string,
    itemId: string,
    data: UpdateCartItemDto,
  ): Promise<ICart | null> {
    // Find the cart
    const cart = await Cart.findOne({ userId, _id: cartId, isActive: true });
    if (!cart) return null;

    // Find the item in the cart
    const item = cart.items.find(
      (i) => i.itemId?.toString() === itemId.toString(),
    );
    if (!item) return cart;

    // Fetch product for price, discount, variants, options, etc.
    const product = await Product.findById(item.productId);
    if (!product) return cart;

    // Update quantity if provided
    if (data.quantity !== undefined) item.quantity = data.quantity;

    // Update variants if provided
    if (data.variants) {
      item.variants = this.mapOptionGroups(data.variants, product.variants);
    }

    // Update options if provided
    if (data.options) {
      item.options = this.mapOptionGroups(data.options, product.options);
    }

    // Always update price, discount, and other product fields to keep in sync
    item.price = product.price;
    item.discount = product.discount || 0;
    item.currency = product.currency;
    item.name = product.name;
    item.slug = product.slug;
    item.categoryId = product.categoryId;
    item.images = product.images || [];
    item.productType = product.productType;

    // Use the shared function to calculate subtotal
    item.subtotal = this.calculateCartItemSubtotal(product, item);

    // Recalculate cart total
    cart.total = cart.items.reduce((acc, item) => acc + item.subtotal, 0);

    await cart.save();
    return cart;
  }

  /**
   * Get active cart by user and outlet
   */
  async getActiveCart(userId: string, outletId: string): Promise<ICart | null> {
    return Cart.findOne({ userId, outletId, isActive: true });
  }

  async getAllCarts(userId: string): Promise<ICart[]> {
    // Aggregation to fetch carts with outlet details (name, image, averageRating)
    const carts = await Cart.aggregate([
      {
        $match: {
          userId:
            typeof userId === "string"
              ? new mongoose.Types.ObjectId(userId)
              : userId,
          isActive: true,
        },
      },
      {
        $lookup: {
          from: "outlets",
          let: { outletId: "$outletId" },
          pipeline: [
            {
              $match: {
                $expr: { $eq: ["$_id", "$$outletId"] },
              },
            },
            {
              $lookup: {
                from: "businesses",
                localField: "businessId",
                foreignField: "_id",
                pipeline: [{ $project: { logoUrl: 1 } }],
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
              $addFields: {
                outletImage: { $ifNull: ["$image", null] },
                businessLogoUrl: { $ifNull: ["$business.logoUrl", null] },
              },
            },
            {
              $project: {
                name: 1,
                outletImage: 1,
                businessLogoUrl: 1,
                image: 1,
                averageRating: {
                  $round: [{ $ifNull: ["$averageRating", 0] }, 1],
                },
                totalRating: { $ifNull: ["$totalRating", 0] },
              },
            },
          ],
          as: "outlet",
        },
      },
      {
        $unwind: {
          path: "$outlet",
          preserveNullAndEmptyArrays: true,
        },
      },
    ]);
    return carts;
  }

  async getAllCartsWithOrderId(carts: any[]): Promise<ICartExtended[]> {
    carts = carts.map((cart) => ({
      ...cart,
      orderId: OrderService.generateOrderId(),
    }));

    return carts;
  }

  /**
   * Remove an item from cart
   */
  async removeItem(
    userId: string,
    cartId: string,
    itemId: string,
  ): Promise<ICart | null> {
    const cart = await Cart.findOne({ userId, _id: cartId, isActive: true });
    if (!cart) throw new CustomError("Cart not found", 404);

    cart.items = cart.items.filter(
      (item) => item.itemId?.toString() !== itemId?.toString(),
    );

    if (cart.items.length === 0) {
      await cart.deleteOne();
      return cart;
    }

    cart.total = cart.items.reduce((acc, item) => acc + item.subtotal, 0);
    await cart.save();
    return cart;
  }

  /**
   * Clear cart (delete cart completely)
   */
  async clearCart(
    userId: ObjectId | string,
    outletId: string,
  ): Promise<boolean> {
    const result = await Cart.findOneAndDelete({
      userId,
      outletId,
      isActive: true,
    });
    return !!result;
  }

  async clearCartAll(userId: string): Promise<boolean> {
    const result = await Cart.findOneAndDelete({
      userId,
      isActive: true,
    });
    return !!result;
  }

  async getEstimate(userId: string, estimate: GetEstimateDto) {
    const carts = await this.getAllCarts(userId);

    return await EstimateService.calculateEstimateMinified({
      carts,
      userId,
      ...estimate,
    });
  }

  // TODO: setup Recurring payment for card.

  async checkout(
    userId: string,
    data: CheckoutRequestDto,
  ): Promise<CheckoutResponseDto> {
    // if (isProd) {
    //   throw new CustomError(
    //     "Service is Temporarily under maintenance, Please Try again later!!!",
    //     503,
    //   );
    // }

    if (isDev) logger.info(`checkout ${userId}`, data);

    const user = await UserService.getById(userId);
    const foundCarts = await this.getAllCarts(userId);
    // checkout is mean to get all the items in the cart put them together,
    // option to walkin or get the items delivered
    // Check our service charges / estimated delivery fees
    // put the prices of all the carts together and initiate a payment link
    // add the carts into the payment metadata.
    // return the payment link to the user

    if (!foundCarts?.length) {
      throw new CustomError("Cart Empty", 400);
    }

    const carts = await this.getAllCartsWithOrderId(foundCarts);

    const email = user?.email || data.email;
    // if (!email) throw new CustomError("Email Is required", 400);

    if (!email) {
      data.email = PAYSTACK_CUSTOMER_ON_BEHALF_EMAIL;
    }

    const { paymentMethod, paymentChannel, deliveryType, dropoff } = data;

    const estimate = await EstimateService.calculateEstimate({
      carts,
      userId,
      ...data,
    });

    const fees = {
      serviceFee: estimate.checkoutSummary.serviceFee,
      deliveryFee: estimate.checkoutSummary.deliveryFee,
    };

    const settings = await SettingsService.getSettingsCached();
    const minimumOrderValue = settings.customer.minimumOrderValue;

    // const total = carts.reduce((acc, cart) => acc + cart.total, 0);
    // const totalWithFees = total + fees.serviceFee + fees.deliveryFee;

    const paymentSummary = {
      subtotal: estimate.checkoutSummary.itemsSubtotal,
      deliveryFee: fees.deliveryFee,
      serviceFee: fees.serviceFee,
      tip: data?.tip || 0,
      total: estimate.checkoutSummary.totalPayable,
    };

    // logger.info({
    //   paymentSummary,
    // });

    if (paymentSummary.subtotal < minimumOrderValue) {
      throw new CustomError(`Minimum Order Value is ${minimumOrderValue}`, 400);
    }

    // Delivery Type > walkin.
    // if(deliveryType === 'walk-in') {
    //   // place order immediately
    // }
    // Delivery Type > delivery.

    // payment method = wallet
    if (paymentMethod === "wallet") {
      return this.initiateWalletPayment(
        user!,
        data,
        paymentSummary,
        carts,
        estimate,
      );
    } else if (paymentMethod === "online") {
      return this.initiateOnlinePayment(
        user!,
        data,
        paymentSummary,
        carts,
        estimate,
      );
    } else {
      throw new CustomError("Unknown payment Method", 400);
    }

    // return {
    //   deliveryType,
    //   paymentMethod,
    //   dropoff,
    //   payment,
    //   paymentChannel,
    //   paymentSummary,
    //   transaction,
    // };
  }

  async initiateWalletPayment(
    user: IUser,
    data: CheckoutRequestDto,
    paymentSummary: CheckoutResponseDto["paymentSummary"],
    carts: ICartExtended[],
    estimate: EstimateResponse,
  ) {
    const { paymentMethod, paymentChannel, deliveryType, dropoff } = data;
    const userId = user._id;
    const orderIds = carts.map((c) => c.orderId);
    const reference = getReference();

    let payment: any = {
      provider: "quickli",
      link: null,
      reference,
      data: null,
      status: null,
    };

    // check for wallet balance
    const wallet = (await UserWalletService.getWallet(user!._id!))!;
    if (!wallet || wallet.balance < paymentSummary.total) {
      throw new CustomError("INSUFFICIENT_ACCOUNT_BALANCE", 406);
    }

    // Create Checkout Document
    const checkout = await Checkout.create({
      userId: user._id,
      estimate, // Full snapshot
      orderIds: [], // Will be populated by OrderService
      serviceFee: {
        amount: estimate.checkoutSummary.serviceFee,
        currency: wallet.currency || "NGN",
        processed: false,
      },
      payment: {
        provider: "wallet",
        amount: paymentSummary.total,
        status: "paid", // Wallet payment is immediate
      },
      status: "completed", // Immediate completion
      couponDiscount: estimate.checkoutSummary.couponDiscount,
      itemDiscount: estimate.checkoutSummary.itemDiscount,
      appliedCoupons: estimate.appliedCoupons,
    });

    // Debit the user's wallet for the total payment amount
    const couponDiscount = estimate.checkoutSummary.couponDiscount || 0;
    const { transaction } = await UserWalletService.initiateDebitTransaction(
      user!._id!,
      paymentSummary.total,
      {
        reference,
        status: "successful",
        userTransactionType: "order_payment",
        transactionType: "debit",
        description: "Order payment via wallet at checkout",
        // meta: paymentMetadata,
        amount: Number(paymentSummary.total) + couponDiscount,
        netAmount: Number(paymentSummary.total),
        currency: wallet.currency,
        balanceBefore: wallet?.balance || 0,
        balance: wallet?.balance || 0,
        orderIds,
        // provider: "paystack",
        // providerFee: data.fees,
        paymentChannel,
        paymentMethod,
        couponDiscount: couponDiscount > 0 ? couponDiscount : undefined,
        itemDiscount: estimate.checkoutSummary.itemDiscount,
        appliedCoupons: estimate.appliedCoupons,
        // meta: data,
      },
    );

    // Link transaction to checkout
    checkout.transactionId = transaction._id as any;
    await checkout.save();

    if (user) {
      await Promise.all(
        carts.map((cart) =>
          cartService.clearCart(userId, String(cart.outletId)),
        ),
      );
    } else {
      // setup customer information.
    }

    // process order
    await OrderService.createOrdersFromCarts({
      userId,
      carts,
      payment: {
        status: "successful",
        method: "wallet",
        channel: paymentChannel,
        amount: Number(paymentSummary.total),
        currency: wallet.currency,
      },
      deliveryType: deliveryType,
      dropoff: dropoff,
      transactionId: transaction._id as any,
      estimate,
      checkoutId: checkout._id as any,
    });

    payment = {
      ...payment,
      status: "successful",
    };

    // Mark applied coupons as used
    if (estimate.appliedCoupons?.length) {
      await ActivatedCoupon.updateMany(
        { _id: { $in: estimate.appliedCoupons } },
        { applied: true, appliedAt: new Date() },
      );
    }

    return {
      deliveryType,
      paymentMethod,
      dropoff,
      payment,
      paymentChannel,
      paymentSummary,
      transaction: transaction,
    };
  }

  async initiateOnlinePayment(
    user: IUser,
    data: CheckoutRequestDto,
    paymentSummary: CheckoutResponseDto["paymentSummary"],
    carts: ICartExtended[],
    estimate: EstimateResponse,
  ) {
    const { paymentMethod, paymentChannel, deliveryType, dropoff } = data;
    const reference = getReference();
    const userId = user._id;
    const orderIds = carts.map((c) => c.orderId);
    const email = user?.email || data.email!;

    let transaction: ITransaction | null = null;

    let payment: any = {
      provider: "paystack",
      link: null,
      reference,
      data: null,
      status: null,
    };

    // Create Checkout Document (Pending)
    const checkout = await Checkout.create({
      userId: user._id,
      estimate, // Full snapshot
      orderIds: [], // Will be populated by OrderService
      serviceFee: {
        amount: estimate.checkoutSummary.serviceFee,
        currency: "NGN", // Defaulting to NGN for now, should ideally come from estimate or user settings
        processed: false, // Online payment is pending
      },
      payment: {
        provider: "paystack",
        amount: paymentSummary.total,
        status: "pending",
      },
      status: "pending",
      couponDiscount: estimate.checkoutSummary.couponDiscount,
      itemDiscount: estimate.checkoutSummary.itemDiscount,
      appliedCoupons: estimate.appliedCoupons,
    });

    const paymentMetadata = {
      userId: userId.toString(),
      paymentEvent: PaymentEvents.checkout,
      paymentSummary,
      dropoff: data.dropoff,
      carts,
      deliveryType,
      estimate, // Pass estimate to be used in webhook
      checkoutId: checkout._id as any, // Pass checkoutId
      saveCard: data?.saveCard, // Pass saveCard preference
      appliedCouponIds: estimate.appliedCoupons || [], // For coupon revert on failure
      custom_fields: [
        {
          display_name: "Invoice ID",
          variable_name: "invoice_id",
          value: reference,
        },
        {
          display_name: "Cart Items",
          variable_name: "cart_items",
          value: carts
            .map((cart) =>
              cart.items
                .map((item: any) => `${item.quantity} ${item.name}`)
                .join(", "),
            )
            .join("; "),
        },
        {
          display_name: "User ID",
          variable_name: "user_id",
          value: userId,
        },
        {
          display_name: "Total",
          variable_name: "total",
          value: paymentSummary.total,
        },
      ],
    };

    if (paymentChannel === "card" && data?.cardId) {
      // paymentMetadata.paymentEvent =
      // handle charge autorization.
      const card = await CardService.getById(data.cardId);

      if (!card) {
        throw new CustomError(`Card with id ${data?.cardId} not found!`, 404);
      }

      const payout = await PaystackService.transaction.chargeAuthorization({
        authorization_code: card.authorizationCode,
        email: card?.email || email,
        amount: (paymentSummary.total * 100).toFixed(),
        metadata: JSON.stringify(paymentMetadata),
        reference: reference,
        // queue:true
      });

      // Pre-mark coupons as applied to prevent double-spend
      if (estimate.appliedCoupons?.length) {
        await ActivatedCoupon.updateMany(
          { _id: { $in: estimate.appliedCoupons } },
          { applied: true, appliedAt: new Date() },
        );
      }

      const _data = payout.data;

      // console.log(_data);

      payment = {
        ...payment,
        provider: "paystack",
        // link: null,
        // reference: paymentLink.data!.reference,
        data: null,
        status: "successful",
      };

      const metadata = paymentMetadata;
      if (_data?.status === "success") {
        const { currency } = _data;

        transaction = await Transaction.create({
          userId: user!._id,
          userTransactionType: "order_payment",
          transactionType: "debit",
          amount:
            Number(paymentSummary.total) +
            (estimate.checkoutSummary.couponDiscount || 0),
          netAmount: Number(paymentSummary.total),
          currency: currency,
          balanceBefore: user?.wallet?.balance || 0,
          balance: user?.wallet?.balance || 0,
          provider: "paystack",
          reference: _data.reference,
          status: "successful",
          providerFee: _data.fees,
          paymentChannel: _data.channel,
          meta: _data,
          description: "Order payment via Paystack",
          orderIds,
          couponDiscount:
            (estimate.checkoutSummary.couponDiscount || 0) > 0
              ? estimate.checkoutSummary.couponDiscount
              : undefined,
          appliedCoupons: estimate.appliedCoupons,
        });

        // Update Checkout
        checkout.transactionId = transaction._id as any;
        checkout.payment.status = "paid";
        checkout.serviceFee.processed = true; // Payment successful
        checkout.status = "completed";
        await checkout.save();

        if (user) {
          await Promise.all(
            carts.map((cart) =>
              cartService.clearCart(userId, String(cart.outletId)),
            ),
          );
        } else {
          // setup customer information.
        }
        // process order

        await OrderService.createOrdersFromCarts({
          userId,
          carts,
          payment: {
            status: "successful",
            method: "online",
            channel: _data.channel as any,
            amount: Number(paymentSummary.total),
            currency: currency,
          },
          deliveryType: metadata.deliveryType as any,
          dropoff: metadata.dropoff,
          transactionId: transaction._id as any,
          estimate,
          checkoutId: checkout._id as any,
        });
      } else {
        // Inline card charge failed — revert coupons
        if (estimate.appliedCoupons?.length) {
          await ActivatedCoupon.updateMany(
            { _id: { $in: estimate.appliedCoupons } },
            { applied: false, appliedAt: null },
          );
        }
      }
    } else {
      // Payment Method = Online....
      const paymentLink = await PaystackService.transaction.initialize({
        amount: (paymentSummary.total * 100).toFixed(),
        email,
        metadata: JSON.stringify(paymentMetadata),
        reference: reference,
        channels: [paymentChannel],
        callback_url: PaystackService.redirectUrl,
      });

      //MOVED TO PAYMENT SUCCESS HANDLER
      // Pre-mark coupons as applied to prevent double-spend
      // if (estimate.appliedCoupons?.length) {
      //   await ActivatedCoupon.updateMany(
      //     { _id: { $in: estimate.appliedCoupons } },
      //     { applied: true, appliedAt: new Date() },
      //   );
      // }

      payment = {
        provider: "paystack",
        link: paymentLink.data!.authorization_url,
        reference: paymentLink.data!.reference,
        data: paymentLink.data,
        status: "pending",
      };
    }

    return {
      deliveryType,
      paymentMethod,
      dropoff,
      payment,
      paymentChannel,
      paymentSummary,
      transaction,
    };
  }
}

interface CheckoutRequestDto {
  deliveryType: "delivery" | "walk-in";
  // deliveryMethod?: "walker" | "rider"; // Only for delivery
  email?: string;
  saveCard?: boolean;
  dropoff?: {
    lat: number;
    lng: number;
    address: string;
    city: string;
    country: string;
    placeId?: string;
  }; // Only for delivery
  // outletId: string;
  tip?: number; // Optional tip for delivery hero
  paymentMethod: "wallet" | "online"; // card
  paymentChannel: "card" | "bank_transfer" | "bank" | "ussd";
  // 'card','bank','ussd','qr','mobile_money','bank_transfer'
  cardId?: string;
  applyCoupons?: boolean; // Defaults to true
}

interface GetEstimateDto {
  deliveryType: "delivery" | "walk-in";
  dropoff?: {
    lat: number;
    lng: number;
    address: string;
    city: string;
    country: string;
    placeId?: string;
  }; // Only for delivery
  tip?: number; // Optional tip for delivery hero
  paymentMethod: "wallet" | "online"; // card
  applyCoupons?: boolean; // Defaults to true
}

interface CheckoutResponseDto {
  // outletId: string;
  deliveryType: "delivery" | "walk-in";
  // deliveryMethod?: "walker" | "rider";
  dropoff?: {
    lat: number;
    lng: number;
    address: string;
    city: string;
    country: string;
    placeId?: string;
  };
  paymentSummary: {
    subtotal: number;
    deliveryFee: number;
    serviceFee: number;
    tip: number;
    total: number;
  };

  // walletBalance?: number; // If payment is to be made via wallet
  // estimatedDeliveryTime?: string; // e.g., "30 - 40 min"
  // message?: string; // Any additional message
  paymentMethod: string;
  paymentChannel: string;
  payment: {
    provider?: "paystack";
    link?: string;
    reference?: string;
    data?: any;
    status?: "pending" | "successful" | "failed";
  };
  transaction: ITransaction | null;

  // link?: string; // If payment is to be made via card
  //   payment?: {
  //     method: "wallet" | "online";
  //     status: "pending" | "completed" | "failed";
  //     reference?: string;
  //     data?: any;
  //   };
}

const cartService = new CartService();
export default cartService;
