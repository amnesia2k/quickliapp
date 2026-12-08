import {
  ObjectId,
  Schema,
  model,
  Document,
  AggregatePaginateModel,
  PaginateModel,
} from "mongoose";
import mongoosePaginate from "mongoose-paginate-v2";
import aggregatePaginate from "mongoose-aggregate-paginate-v2";

export type ProductType = "fixed" | "on-demand";

export interface IChoiceItem {
  name: string; // e.g., "Small", "Medium", "Extra Cheese"
  price?: number; // Additional cost if any
}

export interface IChoiceGroup {
  name: string; // e.g., "Size", "Spice Level", "Toppings"
  isRequired?: boolean;
  items: IChoiceItem[];
}

export interface IProduct extends Document {
  _id: ObjectId;
  businessId: ObjectId;
  outletId: ObjectId;
  name: string;
  slug?: string;
  categoryId: ObjectId; // References Category
  images: string[];
  price: number;
  currency: string; // always "NGN" for now.
  discount?: number;
  inStock: boolean; // this is for productType `on-demand`
  availableQuantity?: number; // this is for productType `fixed`
  isVisible: boolean;
  live: boolean;
  description?: string;
  tags?: string[];
  productType: ProductType; // fixed or on-demand
  variants?: IChoiceGroup[]; // For size, spice level, etc.
  options?: IChoiceGroup[]; // For add-ons/customizations
  isDeleted?: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const ChoiceItemSchema = new Schema<IChoiceItem>({
  name: { type: String, required: true },
  price: { type: Number },
});

const ChoiceGroupSchema = new Schema<IChoiceGroup>({
  name: { type: String, required: true },
  isRequired: { type: Boolean, default: false },
  items: { type: [ChoiceItemSchema], default: [] },
});

export interface IProductModel
  extends PaginateModel<IProduct>, AggregatePaginateModel<IProduct> {}

const ProductSchema = new Schema<IProduct>(
  {
    businessId: {
      type: Schema.Types.ObjectId,
      ref: "Business",
      required: true,
    },
    outletId: {
      type: Schema.Types.ObjectId,
      ref: "Outlet",
      required: true,
    },

    name: { type: String, required: true },
    slug: { type: String },
    categoryId: {
      type: Schema.Types.ObjectId,
      ref: "Category",
      required: true,
    },
    images: { type: [String], default: [] },
    price: { type: Number, required: true },
    currency: { type: String, default: "NGN" },
    discount: { type: Number },
    inStock: { type: Boolean, default: true },
    // dicountType: 'percentage' | "flat"
    availableQuantity: { type: Number },
    isVisible: { type: Boolean, default: true },
    live: { type: Boolean, default: false, index: true },
    description: { type: String },
    tags: { type: [String], default: [] },
    productType: { type: String, enum: ["fixed", "on-demand"], required: true },
    variants: { type: [ChoiceGroupSchema], default: [] },
    options: { type: [ChoiceGroupSchema], default: [] },
    isDeleted: Boolean,
  },
  { timestamps: true },
);

ProductSchema.plugin(aggregatePaginate);
ProductSchema.plugin(mongoosePaginate);

const Product = model<IProduct, IProductModel>("Product", ProductSchema);

export default Product;
