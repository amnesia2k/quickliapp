import PlatformTransaction, {
  IPlatformTransaction,
} from "@/api/v1/models/PlatformTransactions.model";
import { PipelineStage } from "mongoose";
import { FilterQuery } from "mongoose";
import moment from "moment";
import { Parser } from "json2csv";
import ENV from "@/api/v1/constants/env.constant";

interface GetPlatformTransactionsParams {
  page?: number;
  limit?: number;

  transactionType?: "credit" | "debit";
  userTransactionType?:
    | "vendor_commission"
    | "rider_commission"
    | "user_servicefee"
    | "rider_cancellation_fee";

  status?:
    | "pending"
    | "successful"
    | "failed"
    | "reversed"
    | "scheduled"
    | "declined"
    | "processing";

  startDate?: string;
  endDate?: string;
}

class AdminPlatformTransactionsServiceImpl {
  async getPlatformTransactions(params: GetPlatformTransactionsParams) {
    const {
      page = 1,
      limit = 10,
      transactionType,
      userTransactionType,
      status,
      startDate,
      endDate,
    } = params;

    const match: any = {};

    if (transactionType) {
      match.transactionType = transactionType;
    }

    if (userTransactionType) {
      match.userTransactionType = userTransactionType;
    }

    if (status) {
      match.status = status;
    }

    if (startDate || endDate) {
      match.createdAt = {};

      if (startDate) {
        match.createdAt.$gte = new Date(startDate);
      }

      if (endDate) {
        match.createdAt.$lte = new Date(endDate);
      }
    }

    const pipeline: PipelineStage[] = [
      { $match: match },

      {
        $project: {
          _id: 1,
          userTransactionType: 1,
          transactionType: 1,
          amount: 1,
          netAmount: 1,
          currency: 1,
          grossSales: 1,
          grossProfit: 1,
          vatOnProfit: 1,
          wht: 1,
          status: 1,
          provider: 1,
          paymentChannel: 1,
          paymentMethod: 1,
          orderId: 1,
          transactionId: 1,
          transactionEntityType: 1,
          description: 1,
          commission: 1,
          createdAt: 1,
        },
      },

      { $sort: { createdAt: -1, _id: -1 } },
    ];

    const aggregation = PlatformTransaction.aggregate(
      pipeline as PipelineStage[],
    );

    const options = { page, limit };

    const result = await PlatformTransaction.aggregatePaginate(
      aggregation,
      options,
    );

    return result;
  }

  async getPlatformTransactionsById(transactionId: string) {
    const transaction = await PlatformTransaction.findById(transactionId);

    if (!transaction) {
      throw new Error("Transaction not found");
    }

    return transaction;
  }

  async exportPlatformTransactionsAsCSV() {
    const transactions = await PlatformTransaction.find()
      .sort({ createdAt: -1 })
      .lean();

    if (!transactions.length) {
      return { csv: "", filename: "platform_transactions.csv" };
    }

    const fields = [
      { label: "Transaction ID", value: "_id" },
      { label: "Type", value: "userTransactionType" },
      { label: "Direction", value: "transactionType" },
      { label: "Amount", value: "amount" },
      { label: "Net Amount", value: "netAmount" },
      { label: "Gross Sales", value: "grossSales" },
      { label: "Gross Profit", value: "grossProfit" },
      { label: "Commission", value: "commission" },
      { label: "Currency", value: "currency" },
      { label: "Status", value: "status" },
      { label: "Provider", value: "provider" },
      { label: "Order ID", value: "orderId" },
      { label: "Description", value: "description" },
      {
        label: "Created At",
        value: (row: any) =>
          row.createdAt ? moment(row.createdAt).toISOString() : "",
      },
    ];

    try {
      const parser = new Parser({ fields: fields.map((f) => f.label) });
      const mapped = transactions.map((row: any) => {
        const out: Record<string, any> = {};
        for (const field of fields) {
          let val =
            typeof field.value === "function"
              ? field.value(row)
              : row[field.value];
          if (val === null || typeof val === "undefined") val = "";
          out[field.label] = val;
        }
        return out;
      });
      const csv = parser.parse(mapped);
      return {
        csv,
        filename: `platform_transactions_${ENV.NODE_ENV}_${moment().format("YYYYMMDD_HHmmss")}.csv`,
      };
    } catch (err) {
      throw new Error("Failed to export platform transactions as CSV");
    }
  }
}

const AdminPlatformTransactionsService =
  new AdminPlatformTransactionsServiceImpl();
export default AdminPlatformTransactionsService;
