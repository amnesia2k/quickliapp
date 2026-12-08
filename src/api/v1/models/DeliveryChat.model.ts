import {
  AggregatePaginateModel,
  model,
  ObjectId,
  PaginateModel,
  Schema,
} from "mongoose";

export interface IDeliveryMessage extends Document {
  senderType: "user" | "rider";
  // deliveryStatus: "dropoff",
  deliveryId: ObjectId;
  senderId: ObjectId;
  message: string;
  seen: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const DeliveryMessageSchema = new Schema<IDeliveryMessage>(
  {
    senderId: {
      type: Schema.Types.ObjectId,
      required: true,
    },
    //when the rider delivery endoint is done, it will come from the delivery id
    deliveryId: {
      type: String,
      ref: "Delivery",
      required: true,
    },
    senderType: {
      type: String,
      enum: ["user", "rider"],
      required: true,
    },
    message: {
      type: String,
      required: true,
    },
    seen: { type: Boolean, default: false },
  },
  { timestamps: true },
);

export interface IDeliveryMessageSchemaModel
  extends
    PaginateModel<IDeliveryMessage>,
    AggregatePaginateModel<IDeliveryMessage> {}

const DeliveryMessage = model<IDeliveryMessage, IDeliveryMessageSchemaModel>(
  "DeliveryMessage",
  DeliveryMessageSchema,
);

export default DeliveryMessage;
