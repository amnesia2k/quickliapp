import DriverTransaction, {
  IDriverTransaction,
  IDriverTransactionAndQuery,
} from "@/api/v1/models/DriverTransaction.model";
import { ObjectId } from "bson";
import { Types, FilterQuery } from "mongoose";
import { CustomError, toFixedTrunc } from "../../utils";
import DriversWalletService from "../drivers/drivers.wallet.service";
import ENV from "../../constants/env.constant";

class DriverTransactionsImpl {
  /**
   * Build aggregation filter stages for driver transactions
   */
  private buildDriverTransactionFilterStages(params: {
    driverId: string;
    startDate?: Date | string;
    endDate?: Date | string;
    driverTransactionType?:
      | "delivery_payment"
      | "refund"
      | "withdrawal"
      | "adjustment";
    transactionType?: "credit" | "debit";
    status?:
      | "pending"
      | "successful"
      | "failed"
      | "reversed"
      | "scheduled"
      | "declined"
      | "processing";
    reference?: string;
    id?: string;
  }) {
    const match: any = {};
    match.driverId =
      typeof params.driverId === "string" && params.driverId.length === 24
        ? new Types.ObjectId(params.driverId)
        : params.driverId;

    if (params.reference) {
      match.reference = params.reference;
    }
    if (params.id) {
      match._id = new ObjectId(params.id);
    }
    if (params.driverTransactionType) {
      match.driverTransactionType = params.driverTransactionType;
    }
    if (params.transactionType) {
      match.transactionType = params.transactionType;
    }
    if (params.status) {
      match.status = params.status;
    }
    if (params.startDate || params.endDate) {
      match.createdAt = {};
      if (params.startDate) match.createdAt.$gte = new Date(params.startDate);
      if (params.endDate) match.createdAt.$lte = new Date(params.endDate);
    }

    return [{ $match: match }];
  }

  async getDriverTransactionStatements(params: {
    driverId: string;
    startDate?: Date | string;
    endDate?: Date | string;
    driverTransactionType?:
      | "delivery_payment"
      | "refund"
      | "withdrawal"
      | "adjustment";
    transactionType?: "credit" | "debit";
    status?:
      | "pending"
      | "successful"
      | "failed"
      | "reversed"
      | "scheduled"
      | "declined"
      | "processing";
    sort?: any;
    page?: number;
    limit?: number;
    reference?: string;
    id?: string;
  }) {
    const pipeline: any[] = [
      ...this.buildDriverTransactionFilterStages(params),
    ];

    if (typeof params.sort === "string") {
      if (params.sort.toLowerCase() === "asc") {
        params.sort = { createdAt: 1 };
      } else if (params.sort.toLowerCase() === "desc") {
        params.sort = { createdAt: -1 };
      }
    }

    const options = {
      sort: params.sort || { createdAt: -1 },
      page: params.page ?? 1,
      limit: params.limit ?? 20,
    };

    // if (ENV.NODE_ENV === "development") {
    //   await DriversWalletService.mockPayinOrderPayment(params.driverId, 5000);
    // }

    const agg = DriverTransaction.aggregate(pipeline);
    const result = await DriverTransaction.aggregatePaginate(agg, options);
    // TODO: REMOVE LATER
    result.docs = result.docs.map((doc) => {
      doc.amount = toFixedTrunc(doc.amount, 0);
      doc.netAmount = toFixedTrunc(doc.netAmount, 0);
      doc.balanceBefore = toFixedTrunc(doc.balanceBefore || 0, 0);
      doc.balance = toFixedTrunc(doc.balance || 0, 0);
      return doc;
    });
    return result;
  }

  async getDriverTransactionByID(driverId: string, reference: string) {
    const isObjectId = ObjectId.isValid(reference);
    const transaction = await DriverTransaction.findOne({
      driverId,
      ...(isObjectId ? { _id: reference } : { reference }),
    });

    if (!transaction) {
      throw new CustomError("Driver transaction not found", 404);
    }

    return transaction;
  }
}

const DriverTransactionsService = new DriverTransactionsImpl();
export default DriverTransactionsService;
