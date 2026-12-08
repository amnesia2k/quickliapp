import BankAccount, {
  IBankAccount,
  AccountType,
} from "@/api/v1/models/BankAccount.model";
import { BaseServiceModel } from "../../utils/base";
import PaystackService from "../paystack/paystack.service";
import { PaymentEvents } from "../../constants/payments.constant";
import { buildSearchFilter } from "../../utils/search/search.filter.util";
import { Types } from "mongoose";
import { CustomError } from "../../utils";

/**
 * DTO for creating a bank account
 */
export interface CreateBankAccountDto {
  ownerId: IBankAccount["ownerId"];
  ownerType: IBankAccount["ownerType"];
  businessId?: IBankAccount["businessId"];
  accountName: string;
  accountNumber: string;
  bankName: string;
  bankCode?: string;
  accountType: string | AccountType;
  currency?: string;
  country?: string;
  isVerified?: boolean;
}

/**
 * DTO for updating a bank account
 */
export interface UpdateBankAccountDto {
  accountName?: string;
  accountNumber?: string;
  bankName?: string;
  bankCode?: string;
  accountType?: IBankAccount["accountType"];
  currency?: string;
  country?: string;
  isVerified?: boolean;
}

interface GetBankAccountsByOwnerDto {
  ownerId: string;
  ownerType: string;
  search?: string;
  page?: number;
  limit?: number;
}

class BankAccountService extends BaseServiceModel<IBankAccount> {
  static Model = BankAccount;

  async createBankAccount(data: CreateBankAccountDto): Promise<IBankAccount> {
    const account = await BankAccount.create(data);
    return account;
  }

  /**
   * Upserts (creates or updates) the first bank account for the given owner/business.
   * If a bank account exists for the owner/business, it updates it with the new details.
   * If not, it creates a new bank account.
   * Always returns the current (created or updated) bank account.
   */
  async upsertBankAccount(data: CreateBankAccountDto): Promise<IBankAccount> {
    // Find the first bank account for this owner/business
    const query: any = {
      ownerId: data.ownerId,
      ownerType: data.ownerType,
    };
    if (data.businessId) {
      query.businessId = data.businessId;
    }

    // Try to find the first bank account
    let account = await BankAccount.findOne(query);

    if (account) {
      // Update the existing account with new details
      Object.assign(account, data);
      await account.save();
      return account;
    } else {
      // Create a new bank account
      account = await BankAccount.create(data);
      return account;
    }
  }

  async getBankAccountsByOwner({
    ownerId,
    ownerType,
    search,
    page = 1,
    limit = 10,
  }: GetBankAccountsByOwnerDto) {
    const filterStages: any[] = [];

    if (ownerId)
      filterStages.push({
        $match: { ownerId: new Types.ObjectId(ownerId) },
      });

    if (ownerType)
      filterStages.push({
        $match: { ownerType },
      });

    // Search filter (same pattern as other paginated endpoints)
    const searchFilter = buildSearchFilter({ search }, [
      "bankName",
      "accountNumber",
      "accountName",
    ]);

    if (searchFilter) {
      filterStages.push({ $match: searchFilter });
    }

    filterStages.push({
      $project: {
        ownerId: 1,
        ownerType: 1,
        bankName: 1,
        accountName: 1,
        accountNumber: 1,
        createdAt: 1,
      },
    });

    const pipeline = BankAccount.aggregate(filterStages);

    const paginated = await BankAccount.aggregatePaginate(pipeline, {
      page,
      limit,
      sort: { createdAt: -1 },
    });

    return paginated;
  }

  async getBankAccountById(accountId: string) {
    return BankAccount.findById(accountId);
  }

  async updateBankAccount(
    {
      accountId,
      ownerId,
    }: {
      accountId: string;
      ownerId: string;
    },
    data: UpdateBankAccountDto,
  ) {
    const bankAccount = await BankAccount.findOne({ _id: accountId, ownerId });

    if (!bankAccount) {
      throw new CustomError("Bank Account not found!", 404);
    }

    const update = {
      ...data,
      ...(data.accountNumber !== bankAccount?.accountNumber && {
        paymentRecipientCode: null,
      }),
    };

    return BankAccount.findByIdAndUpdate(accountId, update, {
      new: true,
    });
  }

  async deleteBankAccount(accountId: string, ownerId: string) {
    const bankAccount = BankAccount.findByIdAndDelete({
      _id: accountId,
      ownerId,
    });
    if (!bankAccount) {
      throw new CustomError("Bank Account not found!", 404);
    }

    return bankAccount;
  }

  async addRecipientCode(bankAccount: IBankAccount) {
    // Create a Paystack recipient for this bank account (and return recipient_code)
    const recipientPayload = {
      type: bankAccount.accountType, // e.g. "nuban"
      name: bankAccount.accountName,
      account_number: bankAccount.accountNumber,
      bank_code: bankAccount.bankCode || "",
      currency: bankAccount.currency || "NGN",
      // Optional metadata, e.g. owner info
      metadata: {
        userId: bankAccount.ownerId?.toString?.() ?? "",
        paymentEvent:
          bankAccount.ownerType.toLowerCase() === "rider"
            ? PaymentEvents.driverPayout
            : PaymentEvents.outletPayout,
        ownerType: bankAccount.ownerType,
      },
    };

    const paystackRecipientResp =
      await PaystackService.recipient.create(recipientPayload);

    const updatedBankAccount = await BankAccount.findByIdAndUpdate(
      bankAccount._id,
      { paymentRecipientCode: paystackRecipientResp!.data!.recipient_code },
      { new: true },
    );
    return updatedBankAccount;
  }
}

const bankAccountService = new BankAccountService();
export default bankAccountService;
