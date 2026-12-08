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

export interface IWaitlistUser extends Document {
  _id: ObjectId;
  id: string;
  fullName: string;
  email: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface IWaitlistUserModel
  extends PaginateModel<IWaitlistUser>, AggregatePaginateModel<IWaitlistUser> {}

const WaitlistUserSchema = new Schema<IWaitlistUser>(
  {
    fullName: { type: String, required: true },
    email: { type: String, required: true, unique: true },
  },
  { timestamps: true },
);

WaitlistUserSchema.plugin(aggregatePaginate);
WaitlistUserSchema.plugin(mongoosePaginate);

const WaitlistUser = model<IWaitlistUser, IWaitlistUserModel>(
  "WaitlistUser",
  WaitlistUserSchema,
);

export default WaitlistUser;
