import VendorTransaction, {
  IVendorTransaction,
  IVendorTransactionAndQuery,
} from "@/api/v1/models/VendorTransaction.model";
import { ObjectId } from "bson";
import { Types } from "mongoose";
import { CustomError } from "../../utils";
import { buildSearchFilter } from "../../utils/search/search.filter.util";
import UserWalletService from "../users/userwallet.service";
import OutletWalletService from "../outlets/outlets.wallet.service";
import ENV from "../../constants/env.constant";

export class VendorTransactionsImpl {
  /**
   * Build aggregation filter stages for vendor transactions
   */
  private buildVendorTransactionFilterStages(params: {
    ownerId: string;
    startDate?: Date | string;
    endDate?: Date | string;
    userTransactionType?: "order_payment" | "refund" | "withdrawal";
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
    match.ownerId =
      typeof params.ownerId === "string" && params.ownerId.length === 24
        ? new Types.ObjectId(params.ownerId)
        : params.ownerId;

    if (params.reference) {
      match.reference = params.reference;
    }
    if (params.id) {
      match._id = new ObjectId(params.id);
    }
    if (params.userTransactionType) {
      match.userTransactionType = params.userTransactionType;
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

  async getVendorTransactionStatements(params: {
    ownerId: string;
    startDate?: Date | string;
    endDate?: Date | string;
    userTransactionType?: "order_payment" | "refund" | "withdrawal";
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
    search?: string;
  }) {
    const pipeline: any[] = [
      ...this.buildVendorTransactionFilterStages(params),
      {
        $addFields: {
          idString: { $toString: "$_id" },
        },
      },
    ];

    const searchFilter = buildSearchFilter(params, ["idString", "reference"]);
    if (searchFilter) {
      pipeline.push({ $match: searchFilter });
    }
    pipeline.push({
      $project: {
        idString: 0,
      },
    });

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
    //   await OutletWalletService.mockPayinOrderPayment(params.ownerId, 5000);
    // }

    const agg = VendorTransaction.aggregate(pipeline);
    const result = await VendorTransaction.aggregatePaginate(agg, options);
    return result;
  }

  async getVendorTransactionByID(ownerId: string, reference: string) {
    const isObjectId = ObjectId.isValid(reference);
    const transaction = await VendorTransaction.findOne({
      ownerId,
      ...(isObjectId ? { _id: reference } : { reference }),
    });

    if (!transaction) {
      throw new CustomError("Vendor transaction not found", 404);
    }

    return transaction;
  }
}

const VendorTransactionsService = new VendorTransactionsImpl();
export default VendorTransactionsService;
