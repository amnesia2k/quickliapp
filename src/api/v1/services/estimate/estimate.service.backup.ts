// import { ObjectId } from "mongoose";
// import { ICart, CartItem } from "../../models/Cart.model";
// import { ISettings } from "../../models/Settings.model";
// import { ILocation } from "../../models/User.model";
// import Settings from "../../models/Settings.model";
// import Outlet from "../../models/Outlet.model";
// import Business from "../../models/Business.model";
// import { TravelMode } from "../googlemaps/googlemaps.dtos";
// import DriverLocationService from "../drivers/drivers.location.service";
// import logger from "../../utils/logger/logger.util";
// /**
//  * VAT Mode: Determines how VAT is handled for an item
//  * - inclusive: VAT is already included in the price (registered vendors)
//  * - exclusive: VAT must be added on top of the price (unregistered vendors)
//  */
// export type VatMode = "inclusive" | "exclusive";

// /**
//  * Vehicle type for delivery fee calculation
//  */
// export type VehicleType =
//   | "truck"
//   | "car"
//   | "tricycle"
//   | "bicycle"
//   | "motorcycle"
//   | "walker";

// /**
//  * Breakdown for a single cart item with VAT calculations
//  */
// export interface ItemEstimate {
//   itemId?: ObjectId;
//   productId: ObjectId;
//   name: string;
//   quantity: number;
//   unitPrice: number; // Price per unit (before VAT)
//   subtotal: number; // Total for this line item (quantity × unitPrice + variants/options)
//   vatMode: VatMode;
//   netAmount: number; // Amount excluding VAT
//   vatAmount: number; // VAT amount (rounded per item)
//   customerPayable: number; // Amount customer pays for this item (netAmount + vatAmount)
// }

// /**
//  * Surge reason types
//  */
// export type SurgeReason = "rain" | "peak_hours" | "high_demand" | null;

// /**
//  * Delivery fee breakdown per outlet
//  */
// export interface DeliveryEstimate {
//   outletId: ObjectId;
//   vehicleType: VehicleType;
//   distanceKm: number; // Distance in kilometers
//   baseFee: number;
//   perKmFee: number;
//   subtotal: number; // baseFee + (distanceKm × perKmFee)
//   vatAmount: number; // VAT on delivery fee (always applies)
//   customerPayable: number; // subtotal + vatAmount
//   // Surge detection (flagging only, no calculation yet)
//   hasSurge: boolean;
//   surgeReason: SurgeReason;
//   surgeMultiplier: null; // Reserved for future surge calculation
// }

// /**
//  * Service fee breakdown
//  */
// export interface ServiceFeeEstimate {
//   netGoodsValue: number; // Net goods value (sum of all item netAmounts)
//   percentage: number;
//   calculatedAmount: number; // netGoodsValue × percentage
//   cap: number;
//   subtotal: number; // min(calculatedAmount, cap)
//   vatAmount: number; // VAT on service fee (always applies)
//   customerPayable: number; // subtotal + vatAmount
// }

// /**
//  * Payment gateway fee breakdown
//  */
// export interface PaymentGatewayFeeEstimate {
//   amount: number; // Amount before gateway fee
//   percentage: number;
//   additionalFlatFee: number;
//   cap: number;
//   calculatedAmount: number; // (amount × percentage) + additionalFlatFee
//   subtotal: number; // min(calculatedAmount, cap)
//   customerPayable: number; // subtotal (gateway fees typically not vatable)
// }

// /**
//  * Summary totals (accounting-oriented)
//  */
// export interface EstimateSummary {
//   goods: {
//     netAmount: number; // Sum of all item netAmounts
//     vatAmount: number; // Sum of all item vatAmounts
//     customerPayable: number; // Sum of all item customerPayable
//   };
//   serviceFee: ServiceFeeEstimate;
//   delivery: {
//     netAmount: number; // Sum of all delivery subtotals
//     vatAmount: number; // Sum of all delivery vatAmounts
//     customerPayable: number; // Sum of all delivery customerPayable
//   };
//   totals: {
//     totalVat: number; // Sum of all VAT (goods + serviceFee + delivery)
//     grandTotal: number; // Total customer pays
//   };
// }

// /**
//  * Checkout summary (machine-friendly, stable, reconciliation-safe)
//  */
// export interface CheckoutSummary {
//   // Simplified fields for clean checkout UI display
//   amountExcludingVat: number; // Goods total before VAT (for display)
//   totalVat: number; // Single aggregated VAT (items + service + delivery)
//   serviceFee: number; // Service fee (net, VAT not shown separately in UI)
//   deliveryFee: number; // Delivery fee (net, VAT not shown separately in UI)
//   riderTip?: number; // Rider tip (optional, non-vatable, 100% to rider)
//   paymentGatewayFee?: number; // Payment gateway fee (only for online payments)
//   totalPayable: number; // Grand total customer pays

//   //   // Detailed breakdown (kept for backward compatibility and accounting)
//   //  itemsSubtotalExclVat: number; // Items total before VAT
//   //  itemsVat: number; // VAT on items
//   //  itemsSubtotalInclVat: number; // Items total including VAT
//   //  serviceFeeVat: number; // VAT on service fee (calculated internally, not shown in UI)
//   //  serviceFeeTotal: number; // Service fee including VAT
//   //  deliveryFeeVat: number; // VAT on delivery fee (calculated internally, not shown in UI)
//   //  deliveryFeeTotal: number; // Delivery fee including VAT
// }

// /**
//  * Checkout line for UI rendering
//  */
// export interface CheckoutLine {
//   id: number;
//   key: string;
//   title: string;
//   amount: number;
//   emphasis?: "normal" | "strong";
//   meta?: {
//     vatInclusive?: boolean;
//     description?: string;
//   };
// }

// /**
//  * Checkout response (final API response shape)
//  */
// export interface CheckoutResponse {
//   checkoutSummary: CheckoutSummary;
//   checkoutLines: CheckoutLine[];
// }

// /**
//  * Vendor payout estimate (per outlet)
//  * Internal only - for accounting, settlements, payouts
//  */
// export interface VendorPayout {
//   outletId: ObjectId;
//   vatMode: VatMode;

//   grossSales: number; // sum of item.customerPayable
//   netSales: number; // VAT removed if inclusive
//   vatAmount: number; // VAT on items

//   // Quickli platform commission
//   commission: {
//     commissionType: "percentage" | "flat";
//     value: number;
//     amount: number; // Quickli commission amount
//   };

//   // Vendor profit & payout
//   vendorGrossProfit: number; // netSales - commission.amount
//   vatOnVendorProfit: number; // VAT on vendor profit (inclusive)
//   payoutAmount: number; // FINAL vendor payout (vendorGrossProfit - vatOnVendorProfit)

//   // Accounting-only
//   commissionWht: number; // WHT on Quickli commission
// }

// /**
//  * Rider payout estimate (per delivery)
//  */
// export interface RiderPayout {
//   outletId: ObjectId;
//   vehicleType: VehicleType;
//   distanceKm: number;
//   baseFee: number;
//   perKmFee: number;
//   grossDeliveryFee: number; // baseFee + (distanceKm * perKmFee)
//   riderTip: number; // Rider tip (100% to rider, non-vatable, non-commissionable)
//   commission: {
//     commissionType: "percentage" | "flat";
//     value: number;
//     amount: number;
//   };
//   payoutAmount: number; // (grossDeliveryFee - commission.amount) + riderTip
// }

// /**
//  * Payout estimate wrapper
//  */
// export interface PayoutEstimate {
//   vendors: VendorPayout[];
//   riders: RiderPayout[];
// }

// /**
//  * Complete estimate response
//  *
//  * This is the CUSTOMER ESTIMATE (CHECKOUT) only.
//  * It shows what the customer will pay.
//  *
//  * WHT (Withholding Tax) is NOT included here.
//  * WHT belongs to vendor settlement logic only.
//  */
// export interface EstimateResponse {
//   items: ItemEstimate[];
//   deliveries: DeliveryEstimate[];
//   serviceFee?: ServiceFeeEstimate; // Optional - excluded from calculateEstimate
//   paymentGatewayFee?: PaymentGatewayFeeEstimate; // Optional - excluded from calculateEstimate
//   summary?: EstimateSummary; // Optional - excluded from calculateEstimate
//   checkoutSummary: CheckoutSummary; // Machine-friendly, stable, reconciliation-safe
//   checkoutLines: CheckoutLine[]; // UI-friendly, scalable, ordered
//   payoutEstimate: PayoutEstimate;
//   deliveryType: "delivery" | "walk-in";
//   tip?: number; // Tip amount if provided
//   paymentMethod: "wallet" | "online";
// }

// /**
//  * Request parameters for estimate calculation
//  */
// export interface EstimateRequest {
//   carts: ICart[];
//   dropoff?: ILocation; // Optional for walk-in orders
//   vehicleType?: VehicleType;
//   deliveryType: "delivery" | "walk-in";
//   tip?: number; // Optional tip for delivery
//   paymentMethod: "wallet" | "online";
// }

// /**
//  * Estimate Service Implementation
//  *
//  * Key Principle (Keep This in Comments):
//  * "VAT is calculated per line item, rounded once, and then summed.
//  * Subtotals are derived — never used as the basis for VAT."
//  */
// class IEstimateServiceImpl {
//   /**
//    * Round number to 2 decimal places
//    */
//   private round(value: number): number {
//     return Math.round(value * 100) / 100;
//   }

//   /**
//    * Calculate VAT amount from VAT-inclusive price
//    * Formula: VAT = (price × vatRate) / (100 + vatRate)
//    */
//   private extractVatFromInclusive(price: number, vatRate: number): number {
//     if (vatRate <= 0) return 0;
//     const vat = (price * vatRate) / (100 + vatRate);
//     return this.round(vat);
//   }

//   /**
//    * Calculate VAT amount from VAT-exclusive price
//    * Formula: VAT = price × (vatRate / 100)
//    */
//   private calculateVatFromExclusive(price: number, vatRate: number): number {
//     if (vatRate <= 0) return 0;
//     const vat = price * (vatRate / 100);
//     return this.round(vat);
//   }

//   /**
//    * Calculate net amount from VAT-inclusive price
//    * Formula: Net = price - VAT
//    */
//   private calculateNetFromInclusive(price: number, vatRate: number): number {
//     const vat = this.extractVatFromInclusive(price, vatRate);
//     return this.round(price - vat);
//   }

//   /**
//    * Calculate item subtotal including variants and options
//    */
//   private calculateItemSubtotal(item: CartItem): number {
//     let variantTotal = 0;
//     let optionTotal = 0;

//     // Sum variants
//     if (item.variants) {
//       item.variants.forEach((group) => {
//         group.items.forEach((v) => {
//           variantTotal += (v.price || 0) * (v.quantity || 1);
//         });
//       });
//     }

//     // Sum options
//     if (item.options) {
//       item.options.forEach((group) => {
//         group.items.forEach((o) => {
//           optionTotal += (o.price || 0) * (o.quantity || 1);
//         });
//       });
//     }

//     // Base price after discount × quantity + addons
//     const basePrice = (item.price - (item.discount || 0)) * item.quantity;
//     return this.round(basePrice + variantTotal + optionTotal);
//   }

//   /**
//    * Calculate estimate for a single cart item
//    */
//   private calculateItemEstimate(
//     item: CartItem,
//     vatMode: VatMode,
//     vatRate: number,
//   ): ItemEstimate {
//     const subtotal = this.calculateItemSubtotal(item);
//     const unitPrice = item.price - (item.discount || 0);

//     let netAmount: number;
//     let vatAmount: number;
//     let customerPayable: number;

//     if (vatMode === "inclusive") {
//       // VAT is already included in the price
//       vatAmount = this.extractVatFromInclusive(subtotal, vatRate);
//       netAmount = this.calculateNetFromInclusive(subtotal, vatRate);
//       customerPayable = subtotal; // Customer pays the inclusive price
//     } else {
//       // VAT must be added on top
//       netAmount = subtotal;
//       vatAmount = this.calculateVatFromExclusive(subtotal, vatRate);
//       customerPayable = this.round(netAmount + vatAmount);
//     }

//     return {
//       itemId: item.itemId,
//       productId: item.productId,
//       name: item.name,
//       quantity: item.quantity,
//       unitPrice,
//       subtotal,
//       vatMode,
//       netAmount,
//       vatAmount,
//       customerPayable,
//     };
//   }

//   /**
//    * Calculate delivery fee estimate for a single outlet
//    * Note: Tip is handled separately and not included in delivery fee
//    */
//   private calculateDeliveryEstimate(
//     outletId: ObjectId,
//     vehicleType: VehicleType,
//     distanceKm: number,
//     settings: ISettings,
//     vatRate: number,
//   ): DeliveryEstimate {
//     const deliveryFees = this.getDeliveryFeesForVehicle(settings, vehicleType);

//     // // Check max distance for walker
//     // if (vehicleType === "walker" && deliveryFees.maxDistanceKm) {
//     //   if (distanceKm > deliveryFees.maxDistanceKm) {
//     //     // throw new Error(
//     //     //   `Distance ${distanceKm}km exceeds maximum ${deliveryFees.maxDistanceKm}km for walker delivery`,
//     //     // );
//     //   }
//     // }

//     const baseFee = deliveryFees.baseFee || 0;
//     const perKmFee = deliveryFees.perKmFee || 0;
//     const distanceFee = distanceKm * perKmFee;
//     const subtotal = this.round(baseFee + distanceFee);

//     // VAT always applies to delivery fees
//     const vatAmount = 0; // this.calculateVatFromExclusive(subtotal, vatRate);
//     const customerPayable = this.round(subtotal + vatAmount);

//     // Detect surge (flagging only, no calculation)
//     const { hasSurge, surgeReason } = this.detectSurge(
//       vehicleType,
//       distanceKm,
//       settings,
//     );

//     return {
//       outletId,
//       vehicleType,
//       distanceKm,
//       baseFee,
//       perKmFee,
//       subtotal,
//       vatAmount,
//       customerPayable,
//       hasSurge,
//       surgeReason,
//       surgeMultiplier: null, // Reserved for future surge calculation
//     };
//   }

//   /**
//    * Calculate service fee estimate
//    */
//   private calculateServiceFeeEstimate(
//     netGoodsValue: number,
//     settings: ISettings,
//     vatRate: number,
//   ): ServiceFeeEstimate {
//     const { calculatedAmount, cap } = this.calculateServiceFeeAmount(
//       netGoodsValue,
//       settings,
//     );
//     const subtotal = cap > 0 && calculatedAmount > cap ? cap : calculatedAmount;

//     // VAT always applies to service fee
//     const vatAmount = 0; // this.calculateVatFromExclusive(subtotal, vatRate);
//     const customerPayable = this.round(subtotal + vatAmount);

//     // For backward compatibility, include percentage (derived from serviceFeeType)
//     const serviceFeeConfig = settings.customer.serviceFee;
//     const percentage =
//       serviceFeeConfig.serviceFeeType === "percentage"
//         ? serviceFeeConfig.value || 0
//         : 0;

//     return {
//       netGoodsValue,
//       percentage,
//       calculatedAmount,
//       cap,
//       subtotal,
//       vatAmount,
//       customerPayable,
//     };
//   }

//   /**
//    * Calculate payment gateway fee (Paystack)
//    * Only applies when paymentMethod is "online"
//    */
//   private calculatePaymentGatewayFee(
//     amount: number,
//     settings: ISettings,
//   ): PaymentGatewayFeeEstimate {
//     const gatewayConfig = settings.platform.paymentGateway;
//     const percentage = gatewayConfig.percentage || 0;
//     const additionalFlatFee = gatewayConfig.additionalFlatFee || 0;
//     const cap = gatewayConfig.cap || 0;

//     const percentageAmount = this.round((amount * percentage) / 100);
//     const calculatedAmount = this.round(percentageAmount + additionalFlatFee);
//     const subtotal = cap > 0 && calculatedAmount > cap ? cap : calculatedAmount;

//     return {
//       amount,
//       percentage,
//       additionalFlatFee,
//       cap,
//       calculatedAmount,
//       subtotal,
//       customerPayable: subtotal,
//     };
//   }

//   /**
//    * Generate checkout lines for UI rendering
//    * Order: Subtotal → Service Fee → Delivery Fee → VAT → Payment Gateway Fee → Total
//    */
//   private generateCheckoutLines(
//     checkoutSummary: CheckoutSummary,
//   ): CheckoutLine[] {
//     const lines: CheckoutLine[] = [];
//     let id = 1;

//     // Subtotal
//     if (checkoutSummary.amountExcludingVat > 0) {
//       lines.push({
//         id: id++,
//         key: "subtotal",
//         title: "Subtotal",
//         amount: this.round(checkoutSummary.amountExcludingVat),
//         meta: {
//           vatInclusive: false,
//         },
//       });
//     }

//     // Service Fee
//     if (checkoutSummary.serviceFee > 0) {
//       lines.push({
//         id: id++,
//         key: "service_fee",
//         title: "Service Fee",
//         amount: this.round(checkoutSummary.serviceFee),
//       });
//     }

//     // Delivery Fee
//     if (checkoutSummary.deliveryFee > 0) {
//       lines.push({
//         id: id++,
//         key: "delivery_fee",
//         title: "Delivery Fee",
//         amount: this.round(checkoutSummary.deliveryFee),
//       });
//     }

//     // Rider Tip
//     if (checkoutSummary.riderTip && checkoutSummary.riderTip > 0) {
//       lines.push({
//         id: id++,
//         key: "rider_tip",
//         title: "Rider Tip",
//         amount: this.round(checkoutSummary.riderTip),
//         // meta: {
//         //   // description: "100% goes to rider",
//         // },
//       });
//     }

//     // VAT
//     if (checkoutSummary.totalVat > 0) {
//       lines.push({
//         id: id++,
//         key: "vat",
//         title: "VAT",
//         amount: this.round(checkoutSummary.totalVat),
//       });
//     }

//     // Payment Gateway Fee
//     if (
//       checkoutSummary.paymentGatewayFee &&
//       checkoutSummary.paymentGatewayFee > 0
//     ) {
//       lines.push({
//         id: id++,
//         key: "payment_gateway_fee",
//         title: "Payment Gateway Fee",
//         amount: this.round(checkoutSummary.paymentGatewayFee),
//       });
//     }

//     // Total (always included, with emphasis)
//     lines.push({
//       id: id++,
//       key: "total",
//       title: "Total",
//       amount: this.round(checkoutSummary.totalPayable),
//       emphasis: "strong",
//     });

//     return lines;
//   }

//   /**
//    * Generate minified checkout response (checkoutSummary + checkoutLines)
//    */
//   calculateCheckoutMinified(
//     checkoutSummary: CheckoutSummary,
//   ): CheckoutResponse {
//     const checkoutLines = this.generateCheckoutLines(checkoutSummary);

//     return {
//       checkoutSummary,
//       checkoutLines,
//     };
//   }

//   /**
//    * Calculate vendor commission amount
//    */
//   private calculateVendorCommission(
//     netSales: number,
//     settings: ISettings,
//   ): { commissionType: "percentage" | "flat"; value: number; amount: number } {
//     const commissionConfig = settings.vendor.commission;
//     const commissionType = commissionConfig.commissionType;
//     const value = commissionConfig.value || 0;

//     let amount: number;
//     if (commissionType === "percentage") {
//       amount = this.round((netSales * value) / 100);
//     } else {
//       amount = value;
//     }

//     return {
//       commissionType,
//       value,
//       amount: this.round(amount),
//     };
//   }

//   /**
//    * Calculate rider commission amount
//    */
//   private calculateRiderCommission(
//     grossDeliveryFee: number,
//     vehicleType: VehicleType,
//     settings: ISettings,
//   ): { commissionType: "percentage" | "flat"; value: number; amount: number } {
//     const riderConfig = settings.riders.find(
//       (r) => r.vehicleType === vehicleType,
//     );

//     if (!riderConfig) {
//       // Fallback to first rider config or default
//       const fallback = settings.riders[0];
//       if (!fallback) {
//         throw new Error(
//           `Rider config not found for vehicle type: ${vehicleType}`,
//         );
//       }
//       const commissionType = fallback.commission.commissionType;
//       const value = fallback.commission.value || 0;
//       const amount =
//         commissionType === "percentage"
//           ? this.round((grossDeliveryFee * value) / 100)
//           : value;

//       return {
//         commissionType,
//         value,
//         amount: this.round(amount),
//       };
//     }

//     const commissionType = riderConfig.commission.commissionType;
//     const value = riderConfig.commission.value || 0;

//     let amount: number;
//     if (commissionType === "percentage") {
//       amount = this.round((grossDeliveryFee * value) / 100);
//     } else {
//       amount = value;
//     }

//     return {
//       commissionType,
//       value,
//       amount: this.round(amount),
//     };
//   }

//   /**
//    * Calculate vendor payout for a single outlet
//    * Internal, accounting-only. Does NOT affect checkout.
//    */
//   private calculateVendorPayout(
//     outlet: any,
//     business: any,
//     vatMode: VatMode,
//     outletItemEstimates: ItemEstimate[],
//     vatRate: number,
//     settings: ISettings,
//   ): VendorPayout {
//     // Calculate gross sales (sum of customerPayable for items in this outlet)
//     const grossSales = outletItemEstimates.reduce(
//       (sum, item) => sum + item.customerPayable,
//       0,
//     );

//     let netSales: number;
//     let vatAmount: number;

//     if (vatMode === "inclusive") {
//       // Extract VAT from gross sales
//       vatAmount = outletItemEstimates.reduce(
//         (sum, item) => sum + item.vatAmount,
//         0,
//       );
//       netSales = this.round(grossSales - vatAmount);
//     } else {
//       // VAT is already separate
//       vatAmount = outletItemEstimates.reduce(
//         (sum, item) => sum + item.vatAmount,
//         0,
//       );
//       netSales = outletItemEstimates.reduce(
//         (sum, item) => sum + item.netAmount,
//         0,
//       );
//     }

//     // Step 1: Calculate Quickli commission on netSales (existing logic)
//     const commission = this.calculateVendorCommission(netSales, settings);

//     // Step 2: Calculate vendor gross profit
//     // vendorGrossProfit = netSales - commission.amount
//     const vendorGrossProfit = this.round(netSales - commission.amount);

//     // Step 3: Calculate VAT on vendor profit (inclusive)
//     // VAT is inclusive, so: vatOnVendorProfit = vendorGrossProfit * (vatRate / (100 + vatRate))
//     const vatOnVendorProfit = this.round(
//       vendorGrossProfit * (vatRate / (100 + vatRate)),
//     );

//     // Step 4: Calculate vendor final payout
//     // payoutAmount = vendorGrossProfit - vatOnVendorProfit
//     const payoutAmount = this.round(vendorGrossProfit - vatOnVendorProfit);

//     // Step 5: Calculate WHT on Quickli commission (used elsewhere)
//     // WHT rate: 10% for registered, 5% (half of settings.whtRate) for non-registered
//     const whtRate = business.businessRegistered ? 10 : settings.tax.whtRate / 2;

//     const commissionWht = this.round(commission.amount * (whtRate / 100));

//     return {
//       outletId: outlet._id,
//       vatMode,
//       grossSales: this.round(grossSales),
//       netSales: this.round(netSales),
//       vatAmount: this.round(vatAmount),

//       commission,

//       vendorGrossProfit: this.round(vendorGrossProfit),
//       vatOnVendorProfit: this.round(vatOnVendorProfit),
//       payoutAmount: this.round(payoutAmount),

//       commissionWht: this.round(commissionWht),
//     };
//   }

//   /**
//    * Calculate rider payout for a single delivery
//    */
//   private calculateRiderPayout(
//     outletId: ObjectId,
//     vehicleType: VehicleType,
//     distanceKm: number,
//     baseFee: number,
//     perKmFee: number,
//     riderTip: number,
//     settings: ISettings,
//   ): RiderPayout {
//     // Calculate gross delivery fee
//     const grossDeliveryFee = this.round(baseFee + distanceKm * perKmFee);

//     // Calculate commission (on gross delivery fee only, not on tip)
//     const commission = this.calculateRiderCommission(
//       grossDeliveryFee,
//       vehicleType,
//       settings,
//     );

//     // Calculate payout: (grossDeliveryFee - commission.amount) + riderTip
//     const payoutAmount = this.round(
//       grossDeliveryFee - commission.amount + riderTip,
//     );

//     return {
//       outletId,
//       vehicleType,
//       distanceKm,
//       baseFee,
//       perKmFee,
//       grossDeliveryFee,
//       riderTip: this.round(riderTip),
//       commission,
//       payoutAmount,
//     };
//   }

//   /**
//    * Calculate distance between two locations (Haversine formula)
//    * Returns distance in kilometers
//    */
//   calculateDistanceKm(location1: ILocation, location2: ILocation): number {
//     const R = 6371; // Earth's radius in kilometers
//     const dLat = this.toRadians(location2.lat - location1.lat);
//     const dLon = this.toRadians(location2.lng - location1.lng);

//     const a =
//       Math.sin(dLat / 2) * Math.sin(dLat / 2) +
//       Math.cos(this.toRadians(location1.lat)) *
//         Math.cos(this.toRadians(location2.lat)) *
//         Math.sin(dLon / 2) *
//         Math.sin(dLon / 2);

//     const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
//     const distance = R * c;

//     return this.round(distance);
//   }

//   calculateDistanceKm2(location1: ILocation, location2: ILocation): number {
//     const R = 6371; // Earth's radius in kilometers
//     const dLat = this.toRadians(location2.lat - location1.lat);
//     const dLon = this.toRadians(location2.lng - location1.lng);

//     const a =
//       Math.sin(dLat / 2) * Math.sin(dLat / 2) +
//       Math.cos(this.toRadians(location1.lat)) *
//         Math.cos(this.toRadians(location2.lat)) *
//         Math.sin(dLon / 2) *
//         Math.sin(dLon / 2);

//     const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
//     const straightLineDistance = R * c;

//     // Apply road distance multiplier (typically 1.2 - 1.4)
//     const ROAD_MULTIPLIER = 1.3; // Adjust based on your city/region
//     const estimatedRoadDistance = straightLineDistance * ROAD_MULTIPLIER;

//     return this.round(estimatedRoadDistance);
//   }

//   calculateDistanceKm3(
//     location1: ILocation,
//     location2: ILocation,
//     travelMode: TravelMode = "TWO_WHEELER",
//   ): number {
//     const R = 6371; // Earth's radius in kilometers
//     const dLat = this.toRadians(location2.lat - location1.lat);
//     const dLon = this.toRadians(location2.lng - location1.lng);

//     const a =
//       Math.sin(dLat / 2) * Math.sin(dLat / 2) +
//       Math.cos(this.toRadians(location1.lat)) *
//         Math.cos(this.toRadians(location2.lat)) *
//         Math.sin(dLon / 2) *
//         Math.sin(dLon / 2);

//     const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
//     const straightLineDistance = R * c; // <-- This is it!

//     // Get appropriate multiplier based on straight-line distance
//     const multiplier = this.getRoadMultiplier(straightLineDistance, travelMode);

//     const estimatedRoadDistance = straightLineDistance * multiplier;

//     return this.round(estimatedRoadDistance);
//   }

//   private getRoadMultiplier(
//     straightLineDistance: number,
//     travelMode: TravelMode,
//   ): number {
//     const baseMultipliers = {
//       TWO_WHEELER: {
//         short: 2.2, // < 6km straight line
//         medium: 1.6, // 6-10km
//         long: 1.4, // > 10km
//       },
//       WALK: {
//         short: 1.9,
//         medium: 1.4,
//         long: 1.3,
//       },
//       DRIVE: {
//         short: 2.0,
//         medium: 1.5,
//         long: 1.3,
//       },
//       BICYCLE: {
//         short: 2.0,
//         medium: 1.5,
//         long: 1.35,
//       },
//     };

//     const ranges = baseMultipliers[travelMode];

//     if (straightLineDistance < 6) return ranges.short;
//     if (straightLineDistance < 10) return ranges.medium;
//     return ranges.long;
//   }

//   /**
//    * Convert degrees to radians
//    */
//   private toRadians(degrees: number): number {
//     return degrees * (Math.PI / 180);
//   }

//   /**
//    * Helper: Map VehicleType to settings vehicle type
//    * Settings uses: "motorcycle" | "bicycle" | "walker"
//    * VehicleType uses: "motorcycle" | "bicycle" | "walker" | "truck" | "car" | "tricycle"
//    */
//   private mapVehicleTypeToSettingsType(
//     vehicleType: VehicleType,
//   ): "motorcycle" | "bicycle" | "walker" {
//     // Map motorcycle, truck, car, tricycle to "motorcycle" in settings
//     if (
//       vehicleType === "motorcycle" ||
//       vehicleType === "truck" ||
//       vehicleType === "car" ||
//       vehicleType === "tricycle"
//     ) {
//       return "motorcycle";
//     }
//     // bicycle and walker map directly
//     if (vehicleType === "bicycle" || vehicleType === "walker") {
//       return vehicleType;
//     }
//     // Default fallback
//     return "motorcycle";
//   }

//   /**
//    * Helper: Get delivery fees for a vehicle type from settings
//    */
//   private getDeliveryFeesForVehicle(
//     settings: ISettings,
//     vehicleType: VehicleType,
//   ): { baseFee: number; perKmFee: number; maxDistanceKm?: number } {
//     const settingsVehicleType = this.mapVehicleTypeToSettingsType(vehicleType);
//     const deliveryFees = settings.customer.deliveryFees.find(
//       (fee) => fee.vehicleType === settingsVehicleType,
//     );

//     if (!deliveryFees) {
//       // Fallback to first available delivery fee config
//       const fallback = settings.customer.deliveryFees[0];

//       if (!fallback) {
//         throw new Error(
//           `No delivery fees configured for vehicle type: ${vehicleType}`,
//         );
//       }

//       logger.warn(
//         `Delivery fees not configured for vehicle type: ${vehicleType}, using fallback`,
//       );
//       return {
//         baseFee: fallback.baseFee || 0,
//         perKmFee: fallback.perKmFee || 0,
//         maxDistanceKm: fallback.maxDistanceKm,
//       };
//     }

//     return {
//       baseFee: deliveryFees.baseFee || 0,
//       perKmFee: deliveryFees.perKmFee || 0,
//       maxDistanceKm: deliveryFees.maxDistanceKm,
//     };
//   }

//   /**
//    * Helper: Calculate service fee based on serviceFeeType (percentage or flat)
//    */
//   private calculateServiceFeeAmount(
//     netGoodsValue: number,
//     settings: ISettings,
//   ): { calculatedAmount: number; cap: number } {
//     const serviceFeeConfig = settings.customer.serviceFee;
//     const serviceFeeType = serviceFeeConfig.serviceFeeType;
//     const value = serviceFeeConfig.value || 0;
//     const cap = serviceFeeConfig.cap || 0;

//     let calculatedAmount: number;

//     if (serviceFeeType === "percentage") {
//       calculatedAmount = this.round((netGoodsValue * value) / 100);
//     } else {
//       // flat
//       calculatedAmount = value;
//     }

//     return { calculatedAmount, cap };
//   }

//   /**
//    * Detect if surge pricing applies (flagging only, no calculation)
//    *
//    * TODO: Implement actual surge detection logic based on:
//    * - Weather conditions (rain)
//    * - Peak hours
//    * - High demand (rider availability)
//    *
//    * For now, returns false/null as surge rules are not finalized.
//    */
//   private detectSurge(
//     vehicleType: VehicleType,
//     distanceKm: number,
//     settings: ISettings,
//   ): { hasSurge: boolean; surgeReason: SurgeReason } {
//     // Surge detection logic will be implemented later
//     // This is a placeholder that flags surge without calculating it

//     // Check if surge is enabled in platform settings
//     const surgeEnabled = settings.platform?.surgeEnabled || false;

//     if (!surgeEnabled) {
//       return { hasSurge: false, surgeReason: null };
//     }

//     // TODO: Add actual surge detection logic here
//     // For now, always return false until rules are finalized
//     return { hasSurge: false, surgeReason: null };
//   }

//   async getVehicleData(
//     pickup: ILocation,
//   ): Promise<{ vehicleType: VehicleType; travelMode: TravelMode }> {
//     const drivers = await DriverLocationService.findNearbyDriversExtended(
//       pickup.lat,
//       pickup.lng,
//       5,
//       5,
//     );

//     // Map VehicleType to TravelMode using defined enum/values
//     const vehicleTypeToTravelMode: Record<VehicleType, TravelMode> = {
//       truck: "DRIVE",
//       car: "DRIVE",
//       tricycle: "DRIVE",
//       motorcycle: "DRIVE",
//       bicycle: "BICYCLE",
//       walker: "WALK",
//     };

//     // Counter for each vehicle type detected
//     const vehicleTypeCount: Record<VehicleType, number> = {
//       motorcycle: 0,
//       bicycle: 0,
//       car: 0,
//       walker: 0,

//       truck: 0,
//       tricycle: 0,
//     };

//     if (drivers && drivers.length > 0) {
//       // Count occurrences per vehicleType among found drivers
//       for (const d of drivers) {
//         if (d.driver.driverType === "walker") {
//           vehicleTypeCount["walker"]++;
//           continue;
//         }

//         const type = d?.driver?.currentVehicle?.vehicleType;
//         if (type && vehicleTypeCount.hasOwnProperty(type)) {
//           vehicleTypeCount[type as VehicleType]++;
//         }
//       }
//     }

//     // Find the vehicle type with the highest count
//     let vehicleType: VehicleType = "motorcycle"; // default if no drivers or unknown types
//     let maxCount = 0;
//     for (const [type, count] of Object.entries(vehicleTypeCount)) {
//       if (count > maxCount) {
//         maxCount = count;
//         vehicleType = type as VehicleType;
//       }
//     }

//     const travelMode = vehicleTypeToTravelMode[vehicleType];

//     // logger.warn({ vehicleTypeCount });
//     return {
//       vehicleType,
//       travelMode,
//     };
//   }

//   /**
//    * Helper: Batch fetch all necessary data for estimation
//    * Returns generic Maps to avoid multiple DB calls
//    */
//   private async fetchEstimateContext(carts: ICart[]): Promise<{
//     settings: ISettings;
//     outletMap: Map<string, any>;
//     businessMap: Map<string, any>;
//     vatRate: number;
//   }> {
//     // 1. Settings
//     // 2. All Outlets involved
//     const outletIds = [...new Set(carts.map((c) => c.outletId.toString()))];

//     const [settings, outlets] = await Promise.all([
//       Settings.findOne(),
//       Outlet.find({ _id: { $in: outletIds } }),
//     ]);

//     if (!settings) throw new Error("Settings not found");
//     const vatRate = settings.tax.vatRate || 0;

//     // Create Outlet Map
//     const outletMap = new Map<string, any>();
//     const businessIds = new Set<string>();

//     outlets.forEach((o) => {
//       outletMap.set(o._id.toString(), o);
//       if (o.businessId) businessIds.add(o.businessId.toString());
//     });
//     // 3. Batch fetch all Businesses involved
//     const businesses = await Business.find({ _id: { $in: [...businessIds] } });
//     const businessMap = new Map<string, any>();
//     businesses.forEach((b) => businessMap.set(b._id.toString(), b));

//     return { settings, outletMap, businessMap, vatRate };
//   }

//   /**
//    * Helper: Calculate delivery estimates in parallel
//    */
//   private async calculateDeliveryEstimatesParallel(
//     carts: ICart[],
//     dropoff: ILocation,
//     outletMap: Map<string, any>,
//     settings: ISettings,
//     vatRate: number,
//   ): Promise<DeliveryEstimate[]> {
//     const deliveryPromises = carts.map(async (cart) => {
//       const outletIdStr = cart.outletId.toString();
//       const outlet = outletMap.get(outletIdStr);
//       if (!outlet) throw new Error(`Outlet not found: ${cart.outletId}`);

//       const pickup = outlet.location;
//       const { travelMode, vehicleType } = await this.getVehicleData(pickup);
//       const distanceKm = this.calculateDistanceKm3(pickup, dropoff, travelMode);

//       return this.calculateDeliveryEstimate(
//         cart.outletId,
//         vehicleType,
//         distanceKm,
//         settings,
//         vatRate,
//       );
//     });

//     return Promise.all(deliveryPromises);
//   }

//   /**
//    * Main method: Calculate estimate for multiple carts
//    */
//   async calculateEstimate(request: EstimateRequest): Promise<EstimateResponse> {
//     const { carts, dropoff, deliveryType, tip, paymentMethod } = request;

//     // 1. Fetch Context (Optimized)
//     const { settings, outletMap, businessMap, vatRate } =
//       await this.fetchEstimateContext(carts);

//     // 2. Calculate Item Estimates
//     // Track items per outlet for vendor payout calculation
//     const itemEstimates: ItemEstimate[] = [];
//     const itemsByOutlet = new Map<string, ItemEstimate[]>();
//     const vatModesByOutlet = new Map<string, VatMode>();

//     for (const cart of carts) {
//       const outletIdStr = cart.outletId.toString();
//       const outlet = outletMap.get(outletIdStr);
//       if (!outlet) throw new Error(`Outlet not found: ${cart.outletId}`);

//       const business = businessMap.get(outlet.businessId.toString());
//       if (!business)
//         throw new Error(`Business not found for outlet: ${cart.outletId}`);

//       // Determine VAT mode from pre-fetched business data
//       const vatMode: VatMode = business.businessRegistered
//         ? "inclusive"
//         : "exclusive";
//       vatModesByOutlet.set(outletIdStr, vatMode);

//       const outletItems: ItemEstimate[] = [];
//       for (const item of cart.items) {
//         const itemEstimate = this.calculateItemEstimate(item, vatMode, vatRate);
//         itemEstimates.push(itemEstimate);
//         outletItems.push(itemEstimate);
//       }
//       itemsByOutlet.set(outletIdStr, outletItems);
//     }

//     // 3. Calculate Delivery Estimates (Parallelized)
//     const deliveryEstimates: DeliveryEstimate[] = [];

//     if (deliveryType === "delivery") {
//       if (!dropoff) {
//         throw new Error("dropoff location is required for delivery orders");
//       }

//       const results = await this.calculateDeliveryEstimatesParallel(
//         carts,
//         dropoff,
//         outletMap,
//         settings,
//         vatRate,
//       );
//       deliveryEstimates.push(...results);
//     }

//     // 4. Calculate Rider Tip
//     const riderTipTotal = tip ? this.round(tip) : 0;
//     const riderTipPerDelivery =
//       deliveryType === "delivery" && deliveryEstimates.length > 0
//         ? this.round(riderTipTotal / deliveryEstimates.length)
//         : 0;

//     // 5. Calculate Service Fee
//     const netGoodsValue = itemEstimates.reduce(
//       (sum, item) => sum + item.netAmount,
//       0,
//     );

//     const serviceFeeEstimate = this.calculateServiceFeeEstimate(
//       netGoodsValue,
//       settings,
//       vatRate,
//     );

//     // 6. Calculate Totals and Checkout Summary
//     const goodsNetAmount = itemEstimates.reduce(
//       (sum, item) => sum + item.netAmount,
//       0,
//     );
//     const goodsVatAmount = itemEstimates.reduce(
//       (sum, item) => sum + item.vatAmount,
//       0,
//     );
//     const goodsCustomerPayable = itemEstimates.reduce(
//       (sum, item) => sum + item.customerPayable,
//       0,
//     );

//     const deliveryNetAmount = deliveryEstimates.reduce(
//       (sum, del) => sum + del.subtotal,
//       0,
//     );
//     const deliveryVatAmount = deliveryEstimates.reduce(
//       (sum, del) => sum + del.vatAmount,
//       0,
//     );
//     const deliveryCustomerPayable = deliveryEstimates.reduce(
//       (sum, del) => sum + del.customerPayable,
//       0,
//     );

//     // Payment Gateway Fee
//     let paymentGatewayFeeAmount = 0;

//     if (paymentMethod === "online") {
//       const amountBeforeGatewayFee =
//         goodsCustomerPayable +
//         serviceFeeEstimate.customerPayable +
//         deliveryCustomerPayable +
//         riderTipTotal;

//       const paymentGatewayFeeEstimate = this.calculatePaymentGatewayFee(
//         amountBeforeGatewayFee,
//         settings,
//       );
//       paymentGatewayFeeAmount = paymentGatewayFeeEstimate.customerPayable;
//     }

//     const grandTotal =
//       goodsCustomerPayable +
//       serviceFeeEstimate.customerPayable +
//       deliveryCustomerPayable +
//       riderTipTotal +
//       paymentGatewayFeeAmount;

//     // Checkout summary (machine-friendly, stable, reconciliation-safe)
//     const aggregatedTotalVat = this.round(
//       goodsVatAmount + serviceFeeEstimate.vatAmount + deliveryVatAmount,
//     );

//     const checkoutSummary: CheckoutSummary = {
//       amountExcludingVat: this.round(goodsNetAmount),
//       totalVat: aggregatedTotalVat,
//       serviceFee: this.round(serviceFeeEstimate.subtotal),
//       deliveryFee: this.round(deliveryNetAmount),
//       riderTip: riderTipTotal > 0 ? riderTipTotal : undefined,
//       paymentGatewayFee: this.round(paymentGatewayFeeAmount),
//       totalPayable: this.round(grandTotal),
//     };

//     // Generate checkout lines for UI rendering
//     const checkoutResponse = this.calculateCheckoutMinified(checkoutSummary);

//     // 7. Calculate Vendor Payouts (Sync)
//     const vendorPayouts: VendorPayout[] = [];
//     for (const cart of carts) {
//       const outletIdStr = cart.outletId.toString();
//       const outlet = outletMap.get(outletIdStr);
//       const business = businessMap.get(outlet.businessId.toString());
//       const vatMode = vatModesByOutlet.get(outletIdStr);
//       const outletItems = itemsByOutlet.get(outletIdStr);

//       if (!vatMode || !outletItems) {
//         throw new Error(`Missing data for outlet: ${cart.outletId}`);
//       }

//       // Sync call now
//       const vendorPayout = this.calculateVendorPayout(
//         outlet,
//         business,
//         vatMode,
//         outletItems,
//         vatRate,
//         settings,
//       );
//       vendorPayouts.push(vendorPayout);
//     }

//     // 8. Calculate Rider Payouts (Sync)
//     const riderPayouts: RiderPayout[] = [];
//     if (deliveryType === "delivery") {
//       for (const deliveryEstimate of deliveryEstimates) {
//         // Use baseFee and perKmFee from deliveryEstimate (already calculated)
//         const riderPayout = this.calculateRiderPayout(
//           deliveryEstimate.outletId,
//           deliveryEstimate.vehicleType,
//           deliveryEstimate.distanceKm,
//           deliveryEstimate.baseFee,
//           deliveryEstimate.perKmFee,
//           riderTipPerDelivery,
//           settings,
//         );
//         riderPayouts.push(riderPayout);
//       }
//     }

//     return {
//       items: itemEstimates,
//       deliveries: deliveryEstimates,
//       checkoutSummary: checkoutResponse.checkoutSummary,
//       checkoutLines: checkoutResponse.checkoutLines,
//       payoutEstimate: {
//         vendors: vendorPayouts,
//         riders: riderPayouts,
//       },
//       deliveryType,
//       tip,
//       paymentMethod,
//     };
//   }

//   /**
//    * Minified version: Calculate estimate and return only checkoutSummary and checkoutLines
//    * Optimized for speed - reusable logic
//    */
//   async calculateEstimateMinified(
//     request: EstimateRequest,
//   ): Promise<CheckoutResponse> {
//     const { carts, dropoff, deliveryType, tip, paymentMethod } = request;

//     // 1. Fetch Context (Optimized)
//     const { settings, outletMap, businessMap, vatRate } =
//       await this.fetchEstimateContext(carts);

//     // 2. Calculate Item Totals only
//     let goodsNetAmount = 0;
//     let goodsVatAmount = 0;
//     let goodsCustomerPayable = 0;

//     for (const cart of carts) {
//       const outletIdStr = cart.outletId.toString();
//       const outlet = outletMap.get(outletIdStr);
//       if (!outlet) throw new Error(`Outlet not found: ${cart.outletId}`);

//       const business = businessMap.get(outlet.businessId.toString());
//       if (!business)
//         throw new Error(`Business not found for outlet: ${cart.outletId}`);

//       const vatMode: VatMode = business.businessRegistered
//         ? "inclusive"
//         : "exclusive";

//       for (const item of cart.items) {
//         const itemEstimate = this.calculateItemEstimate(item, vatMode, vatRate);
//         goodsNetAmount += itemEstimate.netAmount;
//         goodsVatAmount += itemEstimate.vatAmount;
//         goodsCustomerPayable += itemEstimate.customerPayable;
//       }
//     }

//     // 3. Calculate Delivery Totals (Parallelized)
//     let deliveryNetAmount = 0;
//     let deliveryVatAmount = 0;
//     let deliveryCustomerPayable = 0;

//     if (deliveryType === "delivery") {
//       if (!dropoff) {
//         throw new Error("dropoff location is required for delivery orders");
//       }
//       const deliveryEstimates = await this.calculateDeliveryEstimatesParallel(
//         carts,
//         dropoff,
//         outletMap,
//         settings,
//         vatRate,
//       );

//       deliveryEstimates.forEach((del) => {
//         deliveryNetAmount += del.subtotal;
//         deliveryVatAmount += del.vatAmount;
//         deliveryCustomerPayable += del.customerPayable;
//       });
//     }

//     // 4. Calculate Other Fees
//     const riderTipTotal = tip ? this.round(tip) : 0;
//     const netGoodsValue = goodsNetAmount;

//     const serviceFeeEstimate = this.calculateServiceFeeEstimate(
//       netGoodsValue,
//       settings,
//       vatRate,
//     );

//     let paymentGatewayFeeAmount = 0;
//     if (paymentMethod === "online") {
//       const amountBeforeGatewayFee =
//         goodsCustomerPayable +
//         serviceFeeEstimate.customerPayable +
//         deliveryCustomerPayable +
//         riderTipTotal;

//       const paymentGatewayFeeEstimate = this.calculatePaymentGatewayFee(
//         amountBeforeGatewayFee,
//         settings,
//       );
//       paymentGatewayFeeAmount = paymentGatewayFeeEstimate.customerPayable;
//     }

//     // 5. Final Totals
//     const totalVat = this.round(
//       goodsVatAmount + serviceFeeEstimate.vatAmount + deliveryVatAmount,
//     );
//     const grandTotal = this.round(
//       goodsCustomerPayable +
//         serviceFeeEstimate.customerPayable +
//         deliveryCustomerPayable +
//         riderTipTotal +
//         paymentGatewayFeeAmount,
//     );

//     const checkoutSummary: CheckoutSummary = {
//       amountExcludingVat: this.round(goodsNetAmount),
//       totalVat,
//       serviceFee: this.round(serviceFeeEstimate.subtotal),
//       deliveryFee: this.round(deliveryNetAmount),
//       riderTip: riderTipTotal > 0 ? riderTipTotal : undefined,
//       paymentGatewayFee: this.round(paymentGatewayFeeAmount),
//       totalPayable: grandTotal,
//     };

//     return this.calculateCheckoutMinified(checkoutSummary);
//   }
// }

// const EstimateService = new IEstimateServiceImpl();
// export default EstimateService;
