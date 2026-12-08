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

export interface IContactMessage extends Document {
  _id: ObjectId;
  id: string;
  fullName: string;
  email: string;
  phoneNumber: string;
  message: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface IContactMessageModel
  extends
    PaginateModel<IContactMessage>,
    AggregatePaginateModel<IContactMessage> {}

const ContactMessageSchema = new Schema<IContactMessage>(
  {
    fullName: { type: String, required: true },
    email: { type: String },
    phoneNumber: { type: String },
    message: { type: String, required: true },
  },
  { timestamps: true },
);

ContactMessageSchema.plugin(aggregatePaginate);
ContactMessageSchema.plugin(mongoosePaginate);

const ContactMessage = model<IContactMessage, IContactMessageModel>(
  "ContactMessage",
  ContactMessageSchema,
);

export default ContactMessage;
