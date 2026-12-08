import { Types } from "mongoose";
import User, { IUser } from "../../models/User.model";
import Driver, { IDriver } from "../../models/Driver.model";
import Vendor, { IVendor } from "../../models/Vendor.model";
import { CustomError } from "../../utils";

type AccountEntity =
  | { type: "user"; entity: IUser }
  | { type: "rider"; entity: IDriver }
  | { type: "vendor"; entity: IVendor };

class AdminAccounts {
  private async findAccountById(
    id: Types.ObjectId,
  ): Promise<AccountEntity | null> {
    const [user, rider, vendor] = await Promise.all([
      User.findById(id),
      Driver.findById(id),
      Vendor.findById(id),
    ]);

    if (user) return { type: "user", entity: user };
    if (rider) return { type: "rider", entity: rider };
    if (vendor) return { type: "vendor", entity: vendor };

    return null;
  }

  async deactivateEntity(id: string) {
    if (!Types.ObjectId.isValid(id)) {
      throw new CustomError("Invalid account id", 400);
    }

    const account = await this.findAccountById(new Types.ObjectId(id));

    if (!account) {
      throw new CustomError("Account not found", 404);
    }

    const { entity } = account;

    if (entity.deactivated) {
      throw new CustomError("Account is already deactivated", 400);
    }

    entity.deactivated = true;
    const data = await entity.save();

    return data;
  }

  async reactivateEntity(id: string) {
    if (!Types.ObjectId.isValid(id)) {
      throw new CustomError("Invalid account id", 400);
    }

    const account = await this.findAccountById(new Types.ObjectId(id));

    if (!account) {
      throw new CustomError("Account not found", 404);
    }

    const { entity } = account;

    if (!entity.deactivated) {
      throw new CustomError("Account is not deactivated", 400);
    }

    entity.deactivated = false;
    const data = await entity.save();

    return data;
  }
}

const AdminAccountsService = new AdminAccounts();
export default AdminAccountsService;
