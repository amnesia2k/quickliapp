import { ObjectId, Schema, model, Document } from "mongoose";
import mongoosePaginate from "mongoose-paginate-v2";
import aggregatePaginate from "mongoose-aggregate-paginate-v2";

export interface ICategory extends Document {
  _id: ObjectId;
  businessId: ObjectId; // Reference to the Business
  outletId: ObjectId; // Reference to the Business
  name: string;
  logo?: string; // URL to the category logo/image
  description?: string;
  productCount?: number; // computed via aggregation, not stored
  createdAt: Date;
  updatedAt: Date;
}

const CategorySchema = new Schema<ICategory>(
  {
    businessId: {
      type: Schema.Types.ObjectId,
      ref: "Business",
      required: true,
    },
    outletId: {
      type: Schema.Types.ObjectId,
      ref: "Business",
      required: true,
    },
    name: { type: String, required: true },
    logo: { type: String, default: null },
    description: { type: String },
  },
  { timestamps: true },
);

CategorySchema.plugin(mongoosePaginate);
CategorySchema.plugin(aggregatePaginate);

const Category = model<ICategory>("categories", CategorySchema);
export default Category;
