import Transaction from "@/api/v1/models/Transactions.model";
import User from "@/api/v1/models/User.model";
import Order from "@/api/v1/models/Order.model";
import VendorTransaction from "@/api/v1/models/VendorTransaction.model";
import DriverTransaction from "@/api/v1/models/DriverTransaction.model";
import RefundEvidence from "@/api/v1/models/RefundEvidence.model";
import PlatformTransaction from "@/api/v1/models/PlatformTransactions.model";
import { ObjectId } from "bson";
import { Types } from "mongoose";
import { CustomError, getReference } from "../../../utils";
import UserWalletService from "../../users/userwallet.service";
import OrderPaymentsService from "../../order/order.payments.service";
import { buildSearchFilter } from "@/api/v1/utils/search/search.filter.util";
import moment from "moment";
import { Parser } from "json2csv";
import ENV from "@/api/v1/constants/env.constant";

class AdminUserTransactionsServiceImpl {
  /**
   * Build aggregation filter stages for transactions (admin scope)
   */
  private buildTransactionFilterStages(params: {
    userId?: string;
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

    if (params.userId) {
      match.userId =
        typeof params.userId === "string" && params.userId.length === 24
          ? new Types.ObjectId(params.userId)
          : params.userId;
    }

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

  /**
   * Normalize order query (supports Mongo _id or business orderId)
   */
  private buildOrderQuery(orderId: string) {
    return ObjectId.isValid(orderId)
      ? { _id: new Types.ObjectId(orderId) }
      : { orderId };
  }

  /**
   * Resolve refund amount with sensible fallbacks
   */
  private getRefundAmount(order: any) {
    return order?.payment?.amount ?? order?.total ?? 0;
  }

  /**
   * Fetch pending refund requests for orders yet to reach a rider
   */
  async getPendingRefundRequests(params?: {
    page?: number;
    limit?: number;
    sort?: any;
  }) {
    const allowedStatuses = ["awaiting", "accepted", "ready"];

    const pipeline: any[] = [
      {
        $match: {
          isDeleted: { $ne: true },
          status: { $in: allowedStatuses },
        },
      },
      {
        $lookup: {
          from: "evidences",
          localField: "_id",
          foreignField: "orderId",
          as: "evidence",
        },
      },
      {
        $addFields: {
          evidence: { $arrayElemAt: ["$evidence", 0] },
        },
      },
      {
        $lookup: {
          from: "users",
          localField: "userId",
          foreignField: "_id",
          as: "customer",
        },
      },
      {
        $unwind: {
          path: "$customer",
          preserveNullAndEmptyArrays: true,
        },
      },
      {
        $lookup: {
          from: "outlets",
          localField: "outletId",
          foreignField: "_id",
          as: "outlet",
        },
      },
      {
        $unwind: {
          path: "$outlet",
          preserveNullAndEmptyArrays: true,
        },
      },
      {
        $lookup: {
          from: "businesses",
          localField: "businessId",
          foreignField: "_id",
          as: "business",
        },
      },
      {
        $unwind: {
          path: "$business",
          preserveNullAndEmptyArrays: true,
        },
      },
      {
        $addFields: {
          amountToRefund: {
            $ifNull: ["$evidence.amount", "$payment.amount", "$total"],
          },
          refundReason: { $ifNull: ["$evidence.reason", "$cancelationReason"] },
          evidenceAssets: { $ifNull: ["$evidence.evidence", []] },
          supportTicketId: "$evidence.supportTicketId",
          evidenceReference: "$evidence.reference",
          evidenceCreatedAt: "$evidence.createdAt",
          evidenceUpdatedAt: "$evidence.updatedAt",
        },
      },
      {
        $project: {
          orderDbId: "$_id",
          orderId: "$orderId",
          status: "$status",
          // refundStatus: "pending",
          amountToRefund: "$amountToRefund",
          createdAt: "$createdAt",
          requestedAt: {
            $ifNull: ["$evidenceCreatedAt", "$updatedAt"],
          },
          refundDetails: {
            status: "pending",
            requestedAt: {
              $ifNull: ["$evidenceCreatedAt", "$updatedAt"],
            },
            refundDate: "$evidenceUpdatedAt",
            reason: "$refundReason",
            amount: "$amountToRefund",
            evidence: "$evidenceAssets",
            reference: "$evidenceReference",
            supportTicketId: "$supportTicketId",
          },
          orderSummary: {
            total: "$total",
            payment: "$payment",
            deliveryType: "$deliveryType",
            createdAt: "$createdAt",
            cancelationReason: "$cancelationReason",
            items: {
              $map: {
                input: { $ifNull: ["$items", []] },
                as: "item",
                in: {
                  name: "$$item.name",
                  quantity: "$$item.quantity",
                  subtotal: "$$item.subtotal",
                },
              },
            },
          },
          customer: {
            id: "$customer._id",
            name: "$customer.fullname",
            email: "$customer.email",
            phone: "$customer.phone",
          },
          vendor: {
            businessId: "$business._id",
            businessName: "$business.name",
            outletId: "$outlet._id",
            outletName: "$outlet.name",
          },
        },
      },
    ];

    if (typeof params?.sort === "string") {
      if (params.sort.toLowerCase() === "asc") {
        params.sort = { createdAt: 1 };
      } else if (params.sort.toLowerCase() === "desc") {
        params.sort = { createdAt: -1 };
      }
    }

    const options = {
      sort: params?.sort || { requestedAt: -1, createdAt: -1 },
      page: params?.page ?? 1,
      limit: params?.limit ?? 20,
    };

    const agg = Order.aggregate(pipeline);
    const result = await Order.aggregatePaginate(agg, options);

    return result;
  }

  /**
   * Approve and process a pending refund
   */
  async approveRefund(
    orderId: string,
    opts?: { reason?: string; supportTicketId?: string },
  ) {
    const order = await Order.findOne({
      ...this.buildOrderQuery(orderId),
      isDeleted: { $ne: true },
    });

    if (!order) throw new CustomError("Order not found", 404);

    const allowedStatuses = [
      "awaiting",
      //"accepted", "ready"
    ];
    if (!allowedStatuses.includes(order.status)) {
      throw new CustomError(
        "Only awaiting/accepted/ready orders can be refunded",
        400,
      );
    }

    if (!order.userId) {
      throw new CustomError("Order has no linked user for refund", 400);
    }

    const user = await User.findById(order.userId);
    if (!user) throw new CustomError("User not found", 404);

    const evidence = await RefundEvidence.findOne({ orderId: order._id });

    const refundAmount = this.getRefundAmount(order);
    if (!refundAmount || refundAmount <= 0) {
      throw new CustomError("Invalid refund amount", 400);
    }

    const reference = getReference();
    const balanceBefore = user.wallet?.balance ?? 0;
    const currency = user.wallet?.currency || order.payment?.currency || "NGN";
    const description = `Refund for order ${order.orderId}${
      opts?.supportTicketId ? ` (ticket ${opts.supportTicketId})` : ""
    }`;

    // Use OrderPaymentsService for consistent refund logic
    const { transaction } = await OrderPaymentsService.processUserRefund(order);

    // // Fetch the transaction created by processUserRefund (if any)
    // // Note: processUserRefund might not create a transaction if amount is 0, but we assume it does if successful.
    // // However, processUserRefund does NOT return the transaction object.
    // // We might need to fetch the latest refund transaction for this user/order to link evidence.
    // let transaction: any = null;

    // // Try to find the transaction we just created
    // const recentRefund = await Transaction.findOne({
    //   userTransactionType: "refund",
    //   "meta.orderId": order._id,
    //   userId: order.userId,
    // }).sort({ createdAt: -1 });

    // if (recentRefund) {
    //   transaction = recentRefund;
    // }

    const wallet = await UserWalletService.getWallet(order.userId);

    const transactionId = (transaction as any)?._id;

    const evidenceUpdate: any = {
      amount: Number(refundAmount),
      reference,
    };
    if (transactionId) {
      evidenceUpdate.transactionId = transactionId;
    }
    if (opts?.reason) {
      evidenceUpdate.reason = opts.reason;
    } else if (!evidence?.reason && order.cancelationReason) {
      evidenceUpdate.reason = order.cancelationReason;
    }
    if (opts?.supportTicketId && Types.ObjectId.isValid(opts.supportTicketId)) {
      evidenceUpdate.supportTicketId = new Types.ObjectId(opts.supportTicketId);
    }

    if (evidence) {
      Object.assign(evidence, evidenceUpdate);
      await evidence.save();
    } else {
      await RefundEvidence.create({
        orderId: order._id,
        ...evidenceUpdate,
      });
    }

    // order.status = "canceled";
    // order.canceledBy = order.canceledBy ?? "admin";
    const cancelationReason = opts?.reason ?? order.cancelationReason;
    if (cancelationReason) {
      order.cancelationReason = cancelationReason;
    }
    await order.updateOne({
      status: "canceled",
      canceledBy: order.canceledBy ?? "admin",
      cancelationReason: cancelationReason,
    });

    return { order, wallet, transaction };
  }

  /**
   * Refund metrics for admin dashboard
   */
  async getRefundMetrics() {
    const now = new Date();
    const weekAgo = new Date(now);
    weekAgo.setDate(now.getDate() - 7);

    const allowedStatuses = ["awaiting", "accepted", "ready"];

    const [refundAgg, pendingCountResult, vendorPayoutAgg, driverPayoutAgg] =
      await Promise.all([
        Transaction.aggregate([
          {
            $match: {
              status: "successful",
              userTransactionType: "refund",
              createdAt: { $gte: weekAgo },
            },
          },
          {
            $group: {
              _id: null,
              total: { $sum: "$amount" },
            },
          },
        ]),
        Order.countDocuments({
          isDeleted: { $ne: true },
          status: { $in: allowedStatuses },
        }),
        VendorTransaction.aggregate([
          {
            $match: {
              createdAt: { $gte: weekAgo },
              status: "successful",
              transactionType: "credit",
              userTransactionType: "order_payment",
              orderId: { $ne: null },
            },
          },
          {
            $lookup: {
              from: "orders",
              let: { orderId: "$orderId" },
              pipeline: [
                {
                  $match: {
                    $expr: { $eq: ["$orderId", "$$orderId"] },
                    status: "completed",
                    isDeleted: { $ne: true },
                    updatedAt: { $gte: weekAgo },
                  },
                },
              ],
              as: "orders",
            },
          },
          { $match: { $expr: { $gt: [{ $size: "$orders" }, 0] } } },
          {
            $group: {
              _id: null,
              total: { $sum: "$amount" },
            },
          },
        ]),
        DriverTransaction.aggregate([
          {
            $match: {
              createdAt: { $gte: weekAgo },
              status: "successful",
              transactionType: "credit",
              driverTransactionType: "delivery_payment",
              deliveryId: { $ne: null },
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
                        { $eq: ["$orderId", "$$deliveryId"] },
                        {
                          $and: [
                            { $ne: ["$$deliveryObjectId", null] },
                            { $eq: ["$_id", "$$deliveryObjectId"] },
                          ],
                        },
                      ],
                    },
                    status: "completed",
                    isDeleted: { $ne: true },
                    updatedAt: { $gte: weekAgo },
                  },
                },
              ],
              as: "orders",
            },
          },
          { $match: { $expr: { $gt: [{ $size: "$orders" }, 0] } } },
          {
            $group: {
              _id: null,
              total: { $sum: "$amount" },
            },
          },
        ]),
      ]);

    const totalRefundsThisWeek = refundAgg?.[0]?.total ?? 0;
    const pendingCount = pendingCountResult ?? 0;
    const totalVendorPayouts = vendorPayoutAgg?.[0]?.total ?? 0;
    const totalDriverPayouts = driverPayoutAgg?.[0]?.total ?? 0;
    const totalCompletedPayoutsThisWeek =
      totalVendorPayouts + totalDriverPayouts;

    const refundImpactOnPayouts =
      totalCompletedPayoutsThisWeek > 0
        ? (totalRefundsThisWeek / totalCompletedPayoutsThisWeek) * 100
        : 0;

    return {
      totalRefundsThisWeek,
      pending: pendingCount,
      onHold: pendingCount,
      refundImpactOnPayouts,
    };
  }

  async getAdminUserTransactionStatements(params: {
    startDate?: Date | string;
    endDate?: Date | string;
    transactionType?: "credit" | "debit";
    userTransactionType?: "deposit" | "order_payment" | "refund" | "withdrawal";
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
      ...this.buildTransactionFilterStages(params),
      {
        $lookup: {
          from: "users",
          localField: "userId",
          foreignField: "_id",
          as: "user",
        },
      },
      {
        $unwind: {
          path: "$user",
          preserveNullAndEmptyArrays: true,
        },
      },
      {
        $addFields: {
          name: "$user.fullname",
        },
      },
      {
        $project: {
          user: 0,
        },
      },
    ];

    const searchFilter = buildSearchFilter(params, ["name"]);

    if (searchFilter) {
      pipeline.push({ $match: searchFilter });
    }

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

  async getAdminUserTransactionByID(id: string) {
    const isObjectId = ObjectId.isValid(id);
    const transaction = await Transaction.findOne(
      isObjectId ? { _id: id } : { id },
    );

    if (!transaction) {
      throw new CustomError("Transaction not found", 404);
    }

    const [user, orders] = await Promise.all([
      User.findById(transaction.userId),
      transaction.orderIds && transaction.orderIds.length
        ? Order.find({ orderId: { $in: transaction.orderIds } })
            .populate("businessId")
            .populate("outletId")
        : Promise.resolve([]),
    ]);

    const paymentSummary = transaction.toJSON();

    return {
      // ...paymentSummary,
      paymentSummary,
      user,
      orders,
    };
  }

  async exportUserTransactionsAsCSV() {
    const transactions = await Transaction.aggregate([
      {
        $lookup: {
          from: "users",
          localField: "userId",
          foreignField: "_id",
          as: "user",
        },
      },
      { $unwind: { path: "$user", preserveNullAndEmptyArrays: true } },
      { $addFields: { userName: "$user.fullname" } },
      { $project: { user: 0 } },
      { $sort: { createdAt: -1 } },
    ]);

    if (!transactions.length) {
      return { csv: "", filename: "user_transactions.csv" };
    }

    const fields = [
      { label: "Transaction ID", value: "_id" },
      { label: "Reference", value: "reference" },
      { label: "User Name", value: "userName" },
      { label: "Type", value: "userTransactionType" },
      { label: "Direction", value: "transactionType" },
      { label: "Amount", value: "amount" },
      { label: "Currency", value: "currency" },
      { label: "Status", value: "status" },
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
        filename: `user_transactions_${ENV.NODE_ENV}_${moment().format("YYYYMMDD_HHmmss")}.csv`,
      };
    } catch (err) {
      throw new CustomError("Failed to export user transactions as CSV", 500);
    }
  }

  /**
   * Manually adjust a user's wallet balance
   */
  async adjustUserBalance(
    userId: string,
    amount: number,
    transactionDirection: "credit" | "debit",
    description: string,
  ) {
    if (amount <= 0)
      throw new CustomError("Amount must be greater than 0", 400);

    const user = await User.findById(userId);
    if (!user) throw new CustomError("User not found", 404);

    const reference = getReference();

    // 1. Process Wallet Transaction
    const { transaction, wallet } =
      transactionDirection === "credit"
        ? await UserWalletService.initiateCreditTransaction(userId, amount, {
            description,
            userTransactionType: "adjustment",
            status: "successful",
            provider: "quickli",
            paymentMethod: "wallet",
            paymentChannel: "wallet",
            reference,
          })
        : await UserWalletService.initiateDebitTransaction(userId, amount, {
            description,
            userTransactionType: "adjustment",
            status: "successful",
            provider: "quickli",
            paymentMethod: "wallet",
            paymentChannel: "wallet",
            reference,
          });

    // 2. Mirror in PlatformTransaction
    // Credit user = Debit platform
    // Debit user = Credit platform
    await PlatformTransaction.create({
      userTransactionType: "adjustment",
      transactionType: transactionDirection === "credit" ? "debit" : "credit",
      amount,
      netAmount: amount,
      status: "successful",
      reference,
      description: `User Adjustment: ${description} (User: ${user.fullname})`,
      meta: { userId, originalTransactionId: (transaction as any)._id },
    });

    return { transaction, wallet };
  }

  /**
   * Partial refund for an order
   */
  async partialRefundUser({
    orderId,
    amount,
    reason,
    transactionType = "credit",
  }: {
    orderId: string;
    amount: number;
    reason: string;
    transactionType?: "credit" | "debit";
  }) {
    if (amount <= 0)
      throw new CustomError("Amount must be greater than 0", 400);

    const order = await Order.findOne(this.buildOrderQuery(orderId));
    if (!order) throw new CustomError("Order not found", 404);

    if (!order.userId) {
      throw new CustomError("Order has no linked user for refund", 400);
    }

    const description = `Partial refund for order ${order.orderId}: ${reason}`;

    // Use adjustUserBalance for consistency
    const result = await this.adjustUserBalance(
      String(order.userId),
      amount,
      transactionType,
      description,
    );

    // Link order to transactions if possible
    if ((result.transaction as any)._id) {
      await Promise.all([
        Transaction.updateOne(
          { _id: (result.transaction as any)._id },
          { $push: { orderIds: order.orderId } },
        ),
        PlatformTransaction.updateOne(
          { reference: result.transaction.reference },
          { $set: { orderId: order._id } },
        ),
      ]);
    }

    return result;
  }
}

const AdminUserTransactionsService = new AdminUserTransactionsServiceImpl();
export default AdminUserTransactionsService;
