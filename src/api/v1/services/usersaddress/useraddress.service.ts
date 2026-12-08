import UserAddress, { IUserAddress } from "@/api/v1/models/UserAddress.model";
import { BaseServiceModel } from "../../utils/base";

/**
 * DTO for creating a user address
 */
export interface CreateUserAddressDto {
  userId: IUserAddress["userId"];
  lat: number;
  lng: number;
  address: string;
  city: string;
  country: string;
  label?: string;
  isDefault?: boolean;
}

/**
 * DTO for updating a user address
 */
export interface UpdateUserAddressDto {
  lat?: number;
  lng?: number;
  address?: string;
  city?: string;
  country?: string;
  label?: string;
  isDefault?: boolean;
}

class UserAddressService extends BaseServiceModel<IUserAddress> {
  static Model = UserAddress;

  async createAddress(data: CreateUserAddressDto): Promise<IUserAddress> {
    // If isDefault is true, unset other defaults for this user
    if (data.isDefault && data.userId) {
      await UserAddress.updateMany(
        { userId: data.userId, isDefault: true },
        { $set: { isDefault: false } },
      );
    }
    const address = await UserAddress.create(data);
    return address;
  }

  async getAddressesByUser(userId: string) {
    return UserAddress.find({ userId }).sort({ isDefault: -1, createdAt: -1 });
  }

  async getAddressById(addressId: string) {
    return UserAddress.findById(addressId);
  }

  async updateAddress(addressId: string, data: UpdateUserAddressDto) {
    // If isDefault is being set to true, unset other defaults for this user
    if (data.isDefault) {
      const address = await UserAddress.findById(addressId);
      if (address) {
        await UserAddress.updateMany(
          { userId: address.userId, isDefault: true },
          { $set: { isDefault: false } },
        );
      }
    }
    return UserAddress.findByIdAndUpdate(addressId, data, { new: true });
  }

  async deleteAddress(addressId: string) {
    return UserAddress.findByIdAndDelete(addressId);
  }
}

const userAddressService = new UserAddressService();
export default userAddressService;
