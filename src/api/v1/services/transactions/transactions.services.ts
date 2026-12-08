import Transaction from "@/api/v1/models/Transactions.model";
import { ObjectId } from "bson";
import { Types } from "mongoose";
import { CustomError } from "../../utils";

class TransactionServiceImpl {
  /**
   * Build aggregation filter stages for transactions
   */
  private buildTransactionFilterStages(params: {
    userId: string;
    startDate?: Date | string;
    endDate?: Date | string;
    userTransactionType?: "deposit" | "order_payment" | "refund" | "withdrawal";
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
    // if (params.userId) {
    match.userId =
      typeof params.userId === "string" && params.userId.length === 24
        ? new Types.ObjectId(params.userId)
        : params.userId;
    // }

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

  async getTransactionStatements(params: {
    userId: string;
    startDate?: Date | string;
    endDate?: Date | string;
    userTransactionType?: "deposit" | "order_payment" | "refund" | "withdrawal";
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
      ...this.buildTransactionFilterStages(params),
      // If we need to populate user or orders in future, add lookup/unwind here (see @Transactions.model.ts for available refs)
      // {
      //   $lookup: {
      //     from: "users",
      //     localField: "userId",
      //     foreignField: "_id",
      //     as: "user",
      //   }
      // },
      // { $unwind: { path: "$user", preserveNullAndEmptyArrays: true } }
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

    const agg = Transaction.aggregate(pipeline);
    const result = await Transaction.aggregatePaginate(agg, options);

    return result;
  }

  async getTransactionByID(userId: string, reference: string) {
    const isObjectId = ObjectId.isValid(reference);
    const transaction = await Transaction.findOne({
      userId,
      ...(isObjectId ? { _id: reference } : { reference }),
    });

    if (!transaction) {
      throw new CustomError("Transaction not found", 404);
    }

    return transaction;
  }
}

const TransactionService = new TransactionServiceImpl();
export default TransactionService;
