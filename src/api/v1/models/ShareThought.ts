import mongoose, { Schema, Document } from "mongoose";
import aggregatePaginate from "mongoose-aggregate-paginate-v2";
import mongoosePaginate from "mongoose-paginate-v2";
export interface IThought extends Document {
  userId: mongoose.Types.ObjectId;
  userType: "user" | "rider" | "outlet" | "admin" | "customer";
  category: "suggest" | "improve" | "complain";
  message: string;
  createdAt: Date;
  updatedAt: Date;
}

const ThoughtSchema = new Schema<IThought>(
  {
    userId: { type: Schema.Types.ObjectId, required: true },
    userType: {
      type: String,
      enum: ["user", "rider", "outlet", "admin", "customer"],
      required: true,
    },
    category: {
      type: String,
      enum: ["suggest", "improve", "complain"],
      required: true,
    },
    message: { type: String, required: true },
  },
  { timestamps: true },
);

ThoughtSchema.plugin(mongoosePaginate);
ThoughtSchema.plugin(aggregatePaginate);

export default mongoose.model<IThought>("Thought", ThoughtSchema);
