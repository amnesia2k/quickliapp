import {
  ObjectId,
  Schema,
  model,
  Document,
  PaginateModel,
  AggregatePaginateModel,
} from "mongoose";
import mongoosePaginate from "mongoose-paginate-v2";
import aggregatePaginate from "mongoose-aggregate-paginate-v2";

export interface IChoiceItem {
  id?: string;
  name: string; // e.g., "Small", "Extra Cheese"
  price?: number; // Additional cost if any
  quantity: number; // Count of this choice
}

export interface IChoiceGroup {
  name: string; // e.g., "Size", "Toppings"
  id?: string;
  // isRequired: boolean;
  items: IChoiceItem[];
}

export interface CartItem {
  itemId?: ObjectId;
  productId: ObjectId;
  name: string;
  slug?: string;
  categoryId: ObjectId;
  images: string[];
  price: number; // Base product price
  currency: string; // e.g., NGN
  discount?: number;
  productType: "fixed" | "on-demand";
  quantity: number; // How many of this product
  subtotal: number; // Calculated total for this cart item
  variants?: IChoiceGroup[];
  options?: IChoiceGroup[];
}

export interface ICart extends Document {
  userId: ObjectId;
  outletId: ObjectId;
  items: CartItem[];
  total: number; // Calculated total for the cart
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

// ChoiceItem schema
const ChoiceItemSchema = new Schema<IChoiceItem>(
  {
    id: { type: String },
    name: { type: String, required: true },
    price: { type: Number, default: 0 },
    quantity: { type: Number, required: true, default: 1 },
  },
  { _id: false },
);

// ChoiceGroup schema
const ChoiceGroupSchema = new Schema<IChoiceGroup>(
  {
    id: { type: String },
    name: { type: String, required: true },
    // isRequired: { type: Boolean, default: false },
    items: { type: [ChoiceItemSchema], default: [] },
  },
  { _id: false },
);

// CartItem schema

const CartItemSchema = new Schema<CartItem>(
  {
    itemId: { type: Schema.Types.ObjectId, auto: true },
    productId: { type: Schema.Types.ObjectId, ref: "Product", required: true },
    name: { type: String, required: true },
    slug: { type: String },
    categoryId: {
      type: Schema.Types.ObjectId,
      ref: "Category",
      required: true,
    },
    images: { type: [String], default: [] },
    price: { type: Number, required: true },
    currency: { type: String, required: true, default: "NGN" },
    discount: { type: Number, default: 0 },
    productType: { type: String, enum: ["fixed", "on-demand"], required: true },
    quantity: { type: Number, required: true },
    subtotal: { type: Number, required: true, default: 0 },
    variants: { type: [ChoiceGroupSchema], default: [] },
    options: { type: [ChoiceGroupSchema], default: [] },
  },
  { _id: false },
);

// Cart schema
const CartSchema = new Schema<ICart>(
  {
    userId: { type: Schema.Types.ObjectId, ref: "User", required: true },
    outletId: { type: Schema.Types.ObjectId, ref: "Outlet", required: true },
    items: { type: [CartItemSchema], default: [] },
    total: { type: Number, required: true, default: 0 },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true },
);

// // 🔑 Pre-save hook: auto-calc subtotal for each item + total
// CartSchema.pre("save", function (next) {
//   let cartTotal = 0;

//   this.items.forEach((item) => {
//     let variantTotal = 0;
//     let optionTotal = 0;

//     // Sum variants
//     item.variants?.forEach((group) => {
//       group.items.forEach((v) => {
//         variantTotal += (v.price || 0) * (v.quantity || 1);
//       });
//     });

//     // Sum options
//     item.options?.forEach((group) => {
//       group.items.forEach((o) => {
//         optionTotal += (o.price || 0) * (o.quantity || 1);
//       });
//     });

//     // Apply base product price × quantity + addons
//     const basePrice = (item.price - (item.discount || 0)) * item.quantity;
//     item.subtotal = basePrice + variantTotal + optionTotal;

//     cartTotal += item.subtotal;
//   });

//   this.total = cartTotal;
//   next();
// });

export interface ICartModel
  extends PaginateModel<ICart>, AggregatePaginateModel<ICart> {}

CartSchema.plugin(mongoosePaginate);
CartSchema.plugin(aggregatePaginate);

const Cart = model<ICart, ICartModel>("Cart", CartSchema);

export default Cart;
