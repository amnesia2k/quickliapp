import { IOrder } from "@/api/v1/models/Order.model";
import { IOutlet } from "@/api/v1/models/Outlet.model";
import { ITransaction } from "@/api/v1/models/Transactions.model";

export type IOrderPopulated = Omit<IOrder, "outletId" | "transactionId"> & {
  outletId: IOutlet;
  transactionId?: ITransaction;
};
