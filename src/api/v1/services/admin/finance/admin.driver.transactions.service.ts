import DriverTransaction from "@/api/v1/models/DriverTransaction.model";
import Driver from "@/api/v1/models/Driver.model";
import Order from "@/api/v1/models/Order.model";
import { ObjectId } from "bson";
import { CustomError, getReference, getTimestamp } from "../../../utils";
import { buildSearchFilter } from "../../../utils/search/search.filter.util";
import DriversWalletService from "../../drivers/drivers.wallet.service";
import moment from "moment";
import { Parser } from "json2csv";
import ENV from "@/api/v1/constants/env.constant";

class AdminDriverTransactionsServiceImpl {
  /**
   * Build aggregation filter stages for driver transactions (admin scope)
   */
  private buildDriverTransactionFilterStages(params: {
    startDate?: Date | string;
    endDate?: Date | string;
    transactionType?: "credit" | "debit";
    driverTransactionType?:
      | "delivery_payment"
      | "refund"
      | "withdrawal"
      | "adjustment";
    status?:
      | "pending"
      | "successful"
      | "failed"
      | "reversed"
      | "scheduled"
      | "declined"
      | "processing";
  }) {
    const match: any = {};

    if (params.transactionType) {
      match.transactionType = params.transactionType;
    }
    if (params.driverTransactionType) {
      match.driverTransactionType = params.driverTransactionType;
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

  async getAdminDriverTransactionStatements(params: {
    startDate?: Date | string;
    endDate?: Date | string;
    transactionType?: "credit" | "debit";
    driverTransactionType?:
      | "delivery_payment"
      | "refund"
      | "withdrawal"
      | "adjustment";
    status?:
      | "pending"
      | "successful"
      | "failed"
      | "reversed"
      | "scheduled"
      | "declined"
      | "processing";
    search?: string;
    sort?: any;
    page?: number;
    limit?: number;
  }) {
    const pipeline: any[] = [
      ...this.buildDriverTransactionFilterStages(params),
      {
        $lookup: {
          from: "drivers",
          localField: "driverId",
          foreignField: "_id",
          as: "driver",
        },
      },
      {
        $unwind: {
          path: "$driver",
          preserveNullAndEmptyArrays: true,
        },
      },
      {
        $addFields: {
          deliveryObjectId: {
            $convert: {
              input: "$deliveryId",
              to: "objectId",
              onError: null,
              onNull: null,
            },
          },
        },
      },
      {
        $lookup: {
          from: "orders",
          let: {
            deliveryId: "$deliveryId",
            deliveryObjectId: "$deliveryObjectId",
          },
          pipeline: [
            {
              $match: {
                $expr: {
                  $or: [
                    {
                      $and: [
                        { $ne: ["$$deliveryId", null] },
                        { $eq: ["$orderId", "$$deliveryId"] },
                      ],
                    },
                    {
                      $and: [
                        { $ne: ["$$deliveryObjectId", null] },
                        { $eq: ["$_id", "$$deliveryObjectId"] },
                      ],
                    },
                  ],
                },
              },
            },
          ],
          as: "transactionDeliveries",
        },
      },
      {
        $addFields: {
          name: "$driver.fullname",
          totalDeliveries: { $size: "$transactionDeliveries" },
        },
      },
    ];

    const searchFilter = buildSearchFilter(params, [
      "name",
      "reference",
      "description",
    ]);

    if (searchFilter) {
      pipeline.push({ $match: searchFilter });
    }

    pipeline.push({
      $project: {
        driver: 0,
        deliveryObjectId: 0,
        transactionDeliveries: 0,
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

    const agg = DriverTransaction.aggregate(pipeline);
    const result = await DriverTransaction.aggregatePaginate(agg, options);
    return result;
  }

  async getAdminDriverTransactionByID(id: string) {
    const isObjectId = ObjectId.isValid(id);
    const transaction = await DriverTransaction.findOne(
      isObjectId ? { _id: id } : { id },
    );

    if (!transaction) {
      throw new CustomError("Driver transaction not found", 404);
    }

    const driverId = transaction.driverId;

    const [driverProfile, recentDelivery] = await Promise.all([
      Driver.findById(driverId)
        .populate("currentVehicle")
        .select("-password -tokens")
        .lean(),
      Order.findOne({
        isDeleted: false,
        $or: [
          { driverId },
          { assignedDriverId: driverId },
          { courierId: driverId },
          { "delivery.driverId": driverId },
        ],
      })
        .sort({ createdAt: -1 })
        .lean(),
    ]);

    const paymentSummary = transaction.toJSON();

    return {
      // ...paymentSummary,
      paymentSummary,
      driverProfile,
      recentDelivery,
    };
  }

  async withHoldPayout(id: string) {
    const isObjectId = ObjectId.isValid(id);
    const transaction = await DriverTransaction.findOne(
      isObjectId ? { _id: id } : { id },
    );

    if (!transaction) {
      throw new CustomError("Driver transaction not found", 404);
    }

    if (
      transaction?.driverTransactionType !== "delivery_payment" ||
      transaction.status === "successful"
    ) {
      throw new CustomError("This Payout Cannot be Withheld!", 406);
    }

    return await DriverTransaction.findByIdAndUpdate(
      transaction._id,
      {
        withheld: true,
        withheldAt: getTimestamp(),
      },
      {
        new: true,
      },
    );
  }

  /**
   * Remove withhold status from a driver transaction.
   * @param {string} id
   */
  async approvePayout(id: string) {
    const isObjectId = ObjectId.isValid(id);
    const transaction = await DriverTransaction.findOne(
      isObjectId ? { _id: id } : { id },
    );

    if (!transaction) {
      throw new CustomError("Driver transaction not found", 404);
    }

    if (
      transaction?.driverTransactionType !== "delivery_payment" ||
      transaction.status === "successful"
    ) {
      throw new CustomError("This Payout Cannot be Approved!", 406);
    }

    if (transaction.withheld !== true) {
      throw new CustomError("Transaction is not withheld.", 400);
    }

    // Remove withheld status and timestamp
    return await DriverTransaction.findByIdAndUpdate(
      transaction._id,
      {
        withheld: false,
        withheldAt: null,
      },
      {
        new: true,
      },
    );
  }

  async exportDriverTransactionsAsCSV() {
    const transactions = await DriverTransaction.aggregate([
      {
        $lookup: {
          from: "drivers",
          localField: "driverId",
          foreignField: "_id",
          as: "driver",
        },
      },
      { $unwind: { path: "$driver", preserveNullAndEmptyArrays: true } },
      { $addFields: { driverName: "$driver.fullname" } },
      { $project: { driver: 0 } },
      { $sort: { createdAt: -1 } },
    ]);

    if (!transactions.length) {
      return { csv: "", filename: "driver_transactions.csv" };
    }

    const fields = [
      { label: "Transaction ID", value: "_id" },
      { label: "Reference", value: "reference" },
      { label: "Driver Name", value: "driverName" },
      { label: "Type", value: "driverTransactionType" },
      { label: "Direction", value: "transactionType" },
      { label: "Amount", value: "amount" },
      { label: "Currency", value: "currency" },
      { label: "Status", value: "status" },
      { label: "Delivery ID", value: "deliveryId" },
      { label: "Description", value: "description" },
      {
        label: "Withheld",
        value: (row: any) => (row.withheld ? "Yes" : "No"),
      },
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
        filename: `driver_transactions_${ENV.NODE_ENV}_${moment().format("YYYYMMDD_HHmmss")}.csv`,
      };
    } catch (err) {
      throw new CustomError("Failed to export driver transactions as CSV", 500);
    }
  }
}

const AdminDriverTransactionsService = new AdminDriverTransactionsServiceImpl();
export default AdminDriverTransactionsService;
