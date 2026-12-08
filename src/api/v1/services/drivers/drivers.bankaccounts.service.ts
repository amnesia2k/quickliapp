import { IDriver } from "../../models/Driver.model";
import bankAccountService, {
  CreateBankAccountDto,
  UpdateBankAccountDto,
} from "../bankaccount/bankaccount.service";

class DriversBankaccountServiceImpl {
  /**
   * Driver bank accounts: CRUD (mirrors Business/Outlet bank accounts patterns)
   */
  async createDriverBankAccount(
    driverId: string,
    data: Omit<CreateBankAccountDto, "ownerId" | "ownerType">,
  ) {
    const account = await bankAccountService.createBankAccount({
      ...data,
      ownerId: driverId as unknown as IDriver["_id"],
      ownerType: "Rider",
    });
    return {
      message: "Bank account created successfully",
      account,
    };
  }

  async getDriverBankAccounts(driverId: string) {
    const accounts = await bankAccountService.getBankAccountsByOwner({
      ownerId: driverId,
      ownerType: "Rider",
    });
    return {
      message: "Bank accounts retrieved successfully",
      accounts,
    };
  }

  async getDriverBankAccountById(accountId: string) {
    const account = await bankAccountService.getBankAccountById(accountId);
    return {
      message: "Bank account retrieved successfully",
      account,
    };
  }

  async updateDriverBankAccount(
    driverId: string,
    accountId: string,
    data: UpdateBankAccountDto,
  ) {
    const updatedAccount = await bankAccountService.updateBankAccount(
      { accountId, ownerId: driverId },
      data,
    );
    return {
      message: "Bank account updated successfully",
      account: updatedAccount,
    };
  }

  async deleteDriverBankAccount(driverId: string, accountId: string) {
    const deleted = await bankAccountService.deleteBankAccount(
      accountId,
      driverId,
    );
    return {
      message: "Bank account deleted successfully",
      account: deleted,
    };
  }
}

const DriversBankaccountService = new DriversBankaccountServiceImpl();
export default DriversBankaccountService;
