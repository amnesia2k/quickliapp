import VendorTransaction from "@/api/v1/models/VendorTransaction.model";
import { ObjectId } from "bson";
import { Types } from "mongoose";
import { CustomError, getTimestamp } from "../../../utils";
import moment from "moment";
import { Parser } from "json2csv";
import ENV from "@/api/v1/constants/env.constant";
import PlatformTransaction from "@/api/v1/models/PlatformTransactions.model";
import OutletWalletService from "../../outlets/outlets.wallet.service";
import Order from "@/api/v1/models/Order.model";
import { getReference } from "../../../utils";

class AdminVendorTransactionsServiceImpl {
  /**
   * Build aggregation filter stages for vendor transactions (admin scope)
   */
  private buildVendorTransactionFilterStages(params: {
    startDate?: Date | string;
    endDate?: Date | string;
    transactionType?: "credit" | "debit";
    userTransactionType?: "order_payment" | "refund" | "withdrawal";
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
    if (params.userTransactionType) {
      match.userTransactionType = params.userTransactionType;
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

  async getAdminVendorTransactionStatements(params: {
    startDate?: Date | string;
    endDate?: Date | string;
    transactionType?: "credit" | "debit";
    userTransactionType?: "order_payment" | "refund" | "withdrawal";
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
  }) {
    const pipeline: any[] = [
      ...this.buildVendorTransactionFilterStages(params),
      {
        $lookup: {
          from: "outlets",
          localField: "ownerId",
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
        $addFields: {
          businessLookupId: { $ifNull: ["$outlet.businessId", "$ownerId"] },
        },
      },
      {
        $lookup: {
          from: "businesses",
          localField: "businessLookupId",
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
          outletName: "$outlet.name",
          businessName: "$business.name",
          name: { $ifNull: ["$outlet.name", "$business.name"] },
        },
      },
      {
        $lookup: {
          from: "orders",
          let: { orderId: "$orderId", txnType: "$userTransactionType" },
          pipeline: [
            {
              $match: {
                $expr: {
                  $and: [
                    { $eq: ["$orderId", "$$orderId"] },
                    { $ne: ["$$orderId", null] },
                    { $eq: ["$$txnType", "order_payment"] },
                  ],
                },
              },
            },
          ],
          as: "transactionOrders",
        },
      },
      {
        $lookup: {
          from: "orders",
          let: { outletId: "$ownerId" },
          pipeline: [
            {
              $match: {
                $expr: {
                  $and: [
                    { $eq: ["$outletId", "$$outletId"] },
                    { $ne: ["$isDeleted", true] },
                  ],
                },
              },
            },
            { $group: { _id: null, total: { $sum: 1 } } },
          ],
          as: "ownerOrderCounts",
        },
      },
      {
        $addFields: {
          totalOrders: {
            $cond: [
              {
                $and: [
                  { $eq: ["$userTransactionType", "order_payment"] },
                  { $ne: ["$orderId", null] },
                ],
              },
              { $size: "$transactionOrders" },
              {
                $ifNull: [{ $arrayElemAt: ["$ownerOrderCounts.total", 0] }, 0],
              },
            ],
          },
        },
      },
      {
        $project: {
          outlet: 0,
          business: 0,
          businessLookupId: 0,
          transactionOrders: 0,
          ownerOrderCounts: 0,
        },
      },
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

    const agg = VendorTransaction.aggregate(pipeline);
    const result = await VendorTransaction.aggregatePaginate(agg, options);
    return result;
  }

  async getAdminVendorTransactionByID(id: string) {
    const isObjectId = ObjectId.isValid(id);
    const match: any = isObjectId
      ? { _id: new Types.ObjectId(id) }
      : { id: id };

    const aggregated = await VendorTransaction.aggregate([
      { $match: match },
      {
        $lookup: {
          from: "outlets",
          localField: "ownerId",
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
          localField: "outlet.businessId",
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
          recipientCode: {
            $ifNull: [
              "$meta.recipient",
              {
                $ifNull: [
                  "$meta.recipient_code",
                  {
                    $ifNull: ["$meta.recipientCode", null],
                  },
                ],
              },
            ],
          },
        },
      },
      {
        $lookup: {
          from: "bankaccounts",
          let: { outletId: "$ownerId", recipientCode: "$recipientCode" },
          pipeline: [
            {
              $match: {
                $expr: { $eq: ["$ownerId", "$$outletId"] },
              },
            },
            {
              $addFields: {
                matchScore: {
                  $cond: [
                    { $eq: ["$paymentRecipientCode", "$$recipientCode"] },
                    2, // best match: exact recipient code
                    {
                      $cond: [
                        { $eq: ["$primary", true] },
                        1, // next: primary account
                        0, // fallback: any owner account
                      ],
                    },
                  ],
                },
              },
            },
            { $sort: { matchScore: -1, createdAt: -1 } },
            {
              $project: {
                accountName: 1,
                accountNumber: 1,
                bankName: 1,
                bankCode: 1,
                currency: 1,
                country: 1,
                matchScore: 1,
              },
            },
            { $limit: 1 },
          ],
          as: "bankAccount",
        },
      },
      {
        $addFields: {
          bankDetails: {
            $cond: [
              { $gt: [{ $size: "$bankAccount" }, 0] },
              { $arrayElemAt: ["$bankAccount", 0] },
              {
                $let: {
                  vars: {
                    metaDetails: {
                      $ifNull: [
                        "$meta.details",
                        {
                          $ifNull: [
                            "$meta.recipient_details",
                            "$meta.recipientDetails",
                          ],
                        },
                      ],
                    },
                  },
                  in: {
                    accountName: {
                      $ifNull: [
                        "$$metaDetails.account_name",
                        "$$metaDetails.accountName",
                      ],
                    },
                    accountNumber: {
                      $ifNull: [
                        "$$metaDetails.account_number",
                        "$$metaDetails.accountNumber",
                      ],
                    },
                    bankName: {
                      $ifNull: [
                        "$$metaDetails.bank_name",
                        "$$metaDetails.bankName",
                      ],
                    },
                    bankCode: {
                      $ifNull: [
                        "$$metaDetails.bank_code",
                        "$$metaDetails.bankCode",
                      ],
                    },
                    currency: "$$metaDetails.currency",
                    country: "$$metaDetails.country",
                  },
                },
              },
            ],
          },
        },
      },
      {
        $lookup: {
          from: "vendortransactions",
          let: { outletId: "$ownerId" },
          pipeline: [
            {
              $match: {
                $expr: { $eq: ["$ownerId", "$$outletId"] },
              },
            },
            {
              $facet: {
                totalEarnings: [
                  {
                    $match: {
                      status: "successful",
                      transactionType: "credit",
                      userTransactionType: { $in: ["order_payment", "refund"] },
                    },
                  },
                  { $group: { _id: null, total: { $sum: "$amount" } } },
                ],
                pendingPayout: [
                  {
                    $match: {
                      status: "pending",
                      userTransactionType: "withdrawal",
                      transactionType: "debit",
                    },
                  },
                  { $group: { _id: null, total: { $sum: "$amount" } } },
                ],
              },
            },
          ],
          as: "earningsFacet",
        },
      },
      {
        $lookup: {
          from: "orders",
          let: { businessId: "$business._id" },
          pipeline: [
            {
              $match: {
                $expr: {
                  $and: [
                    { $eq: ["$businessId", "$$businessId"] },
                    { $ne: ["$isDeleted", true] },
                    { $eq: ["$payment.status", "successful"] },
                  ],
                },
              },
            },
            {
              $group: {
                _id: "$outletId",
                totalSales: { $sum: "$payment.amount" },
                orderCount: { $sum: 1 },
              },
            },
            { $sort: { totalSales: -1 } },
            {
              $lookup: {
                from: "outlets",
                localField: "_id",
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
              $project: {
                _id: 0,
                outletId: "$_id",
                name: "$outlet.name",
                totalSales: 1,
                orderCount: 1,
              },
            },
          ],
          as: "topOutlets",
        },
      },
      {
        $lookup: {
          from: "orders",
          let: { outletId: "$ownerId" },
          pipeline: [
            {
              $match: {
                $expr: {
                  $and: [
                    { $eq: ["$outletId", "$$outletId"] },
                    { $ne: ["$isDeleted", true] },
                  ],
                },
              },
            },
            { $sort: { createdAt: -1 } },
            {
              $project: {
                orderId: 1,
                total: 1,
                status: 1,
                payment: 1,
                createdAt: 1,
                outletId: 1,
                customer: 1,
                pickup: 1,
                dropoff: 1,
              },
            },
          ],
          as: "recentOrders",
        },
      },
      {
        $addFields: {
          earningsBreakdown: {
            $let: {
              vars: {
                facet: { $arrayElemAt: ["$earningsFacet", 0] },
              },
              in: {
                totalEarnings: {
                  $let: {
                    vars: {
                      earningsDoc: {
                        $arrayElemAt: ["$$facet.totalEarnings", 0],
                      },
                    },
                    in: { $ifNull: ["$$earningsDoc.total", 0] },
                  },
                },
                pendingPayout: {
                  $let: {
                    vars: {
                      pendingDoc: {
                        $arrayElemAt: ["$$facet.pendingPayout", 0],
                      },
                    },
                    in: { $ifNull: ["$$pendingDoc.total", 0] },
                  },
                },
                withdrawableBalance: {
                  $ifNull: ["$outlet.wallet.balance", 0],
                },
              },
            },
          },
          businessOverview: {
            $cond: [
              { $ifNull: ["$business", false] },
              {
                businessId: "$business._id",
                name: "$business.name",
                email: "$business.email",
                phone: "$business.phone",
                category: {
                  $ifNull: ["$business.businessCategory", "$business.category"],
                },
                wallet: "$business.wallet",
                verification: "$business.verification",
                country: "$business.country",
                owner: "$business.owner",
                outlet: {
                  outletId: "$outlet._id",
                  name: "$outlet.name",
                  averageRating: {
                    $round: [{ $ifNull: ["$outlet.averageRating", 0] }, 1],
                  },
                  status: "$outlet.status",
                  online: "$outlet.online",
                  wallet: "$outlet.wallet",
                  location: "$outlet.location",
                  isHq: "$outlet.isHq",
                },
              },
              null,
            ],
          },
          averageRating: {
            $round: [{ $ifNull: ["$outlet.averageRating", 0] }, 1],
          },
        },
      },
      {
        $project: {
          paymentSummary: {
            _id: "$_id",
            id: "$id",
            ownerId: "$ownerId",
            userTransactionType: "$userTransactionType",
            transactionType: "$transactionType",
            amount: "$amount",
            netAmount: "$netAmount",
            currency: "$currency",
            balanceBefore: "$balanceBefore",
            balance: "$balance",
            provider: "$provider",
            reference: "$reference",
            status: "$status",
            providerFee: "$providerFee",
            paymentChannel: "$paymentChannel",
            paymentMethod: "$paymentMethod",
            meta: "$meta",
            orderId: "$orderId",
            description: "$description",
            createdAt: "$createdAt",
            updatedAt: "$updatedAt",
          },
          businessOverview: 1,
          bankDetails: 1,
          averageRating: 1,
          earningsBreakdown: 1,
          topOutlets: 1,
          recentOrders: 1,
        },
      },
      { $limit: 1 },
    ]);

    const aggregatedResult = aggregated[0];

    if (!aggregatedResult) {
      throw new CustomError("Vendor transaction not found", 404);
    }

    return aggregatedResult;
  }

  async exportVendorTransactionsAsCSV() {
    const transactions = await VendorTransaction.aggregate([
      {
        $lookup: {
          from: "outlets",
          localField: "ownerId",
          foreignField: "_id",
          as: "outlet",
        },
      },
      { $unwind: { path: "$outlet", preserveNullAndEmptyArrays: true } },
      {
        $addFields: {
          businessLookupId: { $ifNull: ["$outlet.businessId", "$ownerId"] },
        },
      },
      {
        $lookup: {
          from: "businesses",
          localField: "businessLookupId",
          foreignField: "_id",
          as: "business",
        },
      },
      { $unwind: { path: "$business", preserveNullAndEmptyArrays: true } },
      {
        $addFields: {
          outletName: "$outlet.name",
          businessName: "$business.name",
        },
      },
      { $project: { outlet: 0, business: 0, businessLookupId: 0 } },
      { $sort: { createdAt: -1 } },
    ]);

    if (!transactions.length) {
      return { csv: "", filename: "vendor_transactions.csv" };
    }

    const fields = [
      { label: "Transaction ID", value: "_id" },
      { label: "Reference", value: "reference" },
      { label: "Business Name", value: "businessName" },
      { label: "Outlet Name", value: "outletName" },
      { label: "Type", value: "userTransactionType" },
      { label: "Direction", value: "transactionType" },
      { label: "Amount", value: "amount" },
      { label: "Net Amount", value: "netAmount" },
      { label: "Currency", value: "currency" },
      { label: "Status", value: "status" },
      { label: "Withheld", value: (row: any) => (row.withheld ? "Yes" : "No") },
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
        filename: `vendor_transactions_${ENV.NODE_ENV}_${moment().format("YYYYMMDD_HHmmss")}.csv`,
      };
    } catch (err) {
      throw new CustomError("Failed to export vendor transactions as CSV", 500);
    }
  }

  async withHoldPayout(id: string) {
    const isObjectId = ObjectId.isValid(id);
    const transaction = await VendorTransaction.findOne(
      isObjectId ? { _id: id } : { id },
    );

    if (!transaction) {
      throw new CustomError("Vendor transaction not found", 404);
    }

    if (
      transaction?.userTransactionType !== "order_payment" ||
      transaction.status === "successful"
    ) {
      throw new CustomError("This Payout Cannot be Withheld!", 406);
    }

    return await VendorTransaction.findByIdAndUpdate(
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
   * Remove withhold status from a vendor transaction.
   * @param {string} id
   */
  async approvePayout(id: string) {
    const isObjectId = ObjectId.isValid(id);
    const transaction = await VendorTransaction.findOne(
      isObjectId ? { _id: id } : { id },
    );

    if (!transaction) {
      throw new CustomError("Vendor transaction not found", 404);
    }

    if (
      transaction?.userTransactionType !== "order_payment" ||
      transaction.status === "successful"
    ) {
      throw new CustomError("This Payout Cannot be Approved!", 406);
    }

    if (transaction.withheld !== true) {
      throw new CustomError("Transaction is not withheld.", 400);
    }

    // Remove withheld status and timestamp
    return await VendorTransaction.findByIdAndUpdate(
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

  /**
   * Adjust a vendor's payout for a specific order.
   * If the transaction is pending, it's finalized and adjusted.
   * If it's successful, a corrective debit/credit is applied.
   */
  async adjustVendorPayout({
    transactionId,
    amount: newAmount,
    reason,
    transactionType = "debit",
  }: {
    transactionId: string;
    amount: number;
    reason: string;
    transactionType?: "credit" | "debit";
  }) {
    if (newAmount < 0) throw new CustomError("Amount cannot be negative", 400);

    // 1. Find the existing vendor transaction
    const originalTrx = await VendorTransaction.findById(transactionId);

    if (!originalTrx) {
      throw new CustomError("Vendor transaction not found", 404);
    }

    const outletId = originalTrx.ownerId;
    const orderDbId = originalTrx.orderId;

    // 2. Fetch the order if available for additional context/descriptions
    const order = orderDbId ? await Order.findById(orderDbId) : null;

    const orderReference = order?.orderId ?? "N/A";
    const originalStatus = originalTrx.status;
    const reference = getReference();

    let transaction: any;
    let wallet: any;

    if (originalStatus === "pending") {
      // 1. Strict Validation: Payouts are inherently credits; no debit adjustments on pending
      if (transactionType === "credit") {
        throw new CustomError(
          "Credit adjustment not allowed for this transaction since its pending",
          400,
        );
      }

      // 2. Strict Accounting Check: Platform records must exist before we proceed
      const platformTransactions = await PlatformTransaction.find({
        transactionId: originalTrx._id,
        userTransactionType: {
          $in: ["vendor_commission", "vendor_servicefee"],
        },
      });

      if (!platformTransactions || platformTransactions.length === 0) {
        throw new CustomError(
          "No platform transactions (commission/fees) found for this pending payout. Adjustment cannot proceed.",
          400,
        );
      }

      // 3. Mark existing platform records as successful
      await PlatformTransaction.updateMany(
        {
          transactionId: originalTrx._id,
          userTransactionType: {
            $in: ["vendor_commission", "vendor_servicefee"],
          },
        },
        { $set: { status: "successful" } },
      );

      const originalAmount = originalTrx.amount;

      // 4. Update the source VendorTransaction
      // originalTrx.amount = newAmount;
      // originalTrx.netAmount = newAmount;
      // originalTrx.status = "successful";
      // originalTrx.description = `Adjusted Payout: ${reason}`;
      // originalTrx.reference = reference;
      // await originalTrx.save();

      // 5. Credit the wallet
      const creditResult = await OutletWalletService.initiateCreditTransaction(
        outletId,
        newAmount,
        {
          query: { _id: originalTrx._id },
          amount: newAmount,
          netAmount: newAmount,
          description: `Adjusted Payout: ${reason}`,
          status: "successful",
        },
      );
      transaction = creditResult.transaction;
      wallet = creditResult.wallet;

      // 6. Record the Adjustment Deduction/Increase
      const deduction = originalAmount - newAmount;
      if (deduction !== 0) {
        await PlatformTransaction.create({
          userTransactionType: "adjustment",
          transactionType: deduction > 0 ? "credit" : "debit", // Deduction means the platform keeps more (credit)
          amount: Math.abs(deduction),
          netAmount: Math.abs(deduction),
          status: "successful",
          reference: reference, // Use the active adjustment reference
          orderId: orderDbId,
          description: `Vendor Payout Adjustment (${originalAmount} -> ${newAmount}): ${reason}`,
          meta: {
            vendorTransactionId: originalTrx._id,
            originalAmount,
            newAmount,
            orderReference,
            adjustmentReason: reason,
          },
          transactionId: originalTrx._id,
          transactionEntityType: "VendorTransaction",
        });
      }
    } else if (originalStatus === "successful") {
      // Logic for successful: Perform direct adjustment based on transactionType
      const description = `Payout adjustment for order ${orderReference}: ${reason}`;

      if (transactionType === "credit") {
        // Credit the vendor
        const creditResult =
          await OutletWalletService.initiateCreditTransaction(
            outletId,
            newAmount,
            {
              description,
              userTransactionType: "adjustment",
              status: "successful",
              reference,
              orderId: orderDbId as any,
            },
          );
        transaction = creditResult.transaction;
        wallet = creditResult.wallet;

        // Platform mirror (Debit Platform)
        await PlatformTransaction.create({
          userTransactionType: "adjustment",
          transactionType: "debit",
          amount: newAmount,
          netAmount: newAmount,
          status: "successful",
          reference,
          orderId: orderDbId,
          description: `Vendor Payout Correction (Credit): ${reason}`,
          meta: { originalTrxId: originalTrx._id, orderReference },
        });
      } else {
        // Debit the vendor
        const debitResult = await OutletWalletService.initiateDebitTransaction(
          outletId,
          newAmount,
          {
            description,
            userTransactionType: "adjustment",
            status: "successful",
            reference,
            orderId: orderDbId as any,
          },
        );
        transaction = debitResult.transaction;
        wallet = debitResult.wallet;

        // Platform mirror (Credit Platform because we are taking money from vendor)
        await PlatformTransaction.create({
          userTransactionType: "adjustment",
          transactionType: "credit",
          amount: newAmount,
          netAmount: newAmount,
          status: "successful",
          reference,
          orderId: orderDbId,
          description: `Vendor Payout Correction (Debit): ${reason}`,
          meta: { originalTrxId: originalTrx._id, orderReference },
        });
      }
    } else {
      throw new CustomError(
        `Cannot adjust transaction with status: ${originalStatus}`,
        400,
      );
    }

    return { transaction, wallet };
  }
}

const AdminVendorTransactionsService = new AdminVendorTransactionsServiceImpl();
export default AdminVendorTransactionsService;
