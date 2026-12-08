import { Request, Response } from "express";
import userAddressService from "../../services/usersaddress/useraddress.service";
import respond from "../../utils/respond";
import mongoose from "mongoose";

/**
 * Get all addresses for a user (user-facing).
 * @route GET /api/v1/user/addresses
 */
export const getUserAddresses = async (req: Request, res: Response) => {
  const userId = req.user?.id || req.query.userId;
  if (!userId || !mongoose.Types.ObjectId.isValid(userId)) {
    return respond(res, 400, "Invalid or missing userId");
  }
  const addresses = await userAddressService.getAddressesByUser(userId);
  respond(res, 200, "Addresses fetched successfully.", addresses);
};

/**
 * Get a single address by addressId (user-facing)
 * @route GET /api/v1/user/addresses/:addressId
 */
export const getUserAddress = async (req: Request, res: Response) => {
  const { addressId } = req.params;
  if (!mongoose.Types.ObjectId.isValid(addressId)) {
    return respond(res, 400, "Invalid addressId");
  }
  const address = await userAddressService.getAddressById(addressId);
  if (!address) {
    return respond(res, 404, "Address not found");
  }
  respond(res, 200, "Address fetched successfully.", address);
};

/**
 * Create a new address for a user (user-facing)
 * @route POST /api/v1/user/addresses
 */
export const createUserAddress = async (req: Request, res: Response) => {
  const userId = req.user?.id || req.body.userId;
  if (!userId || !mongoose.Types.ObjectId.isValid(userId)) {
    return respond(res, 400, "Invalid or missing userId");
  }
  const address = await userAddressService.createAddress({
    ...req.body,
    userId,
  });
  respond(res, 201, "Address created successfully.", address);
};

/**
 * Update an address by addressId (user-facing)
 * @route PATCH /api/v1/user/addresses/:addressId
 */
export const updateUserAddress = async (req: Request, res: Response) => {
  const { addressId } = req.params;
  if (!mongoose.Types.ObjectId.isValid(addressId)) {
    return respond(res, 400, "Invalid addressId");
  }
  const updatedAddress = await userAddressService.updateAddress(
    addressId,
    req.body,
  );
  if (!updatedAddress) {
    return respond(res, 404, "Address not found");
  }
  respond(res, 200, "Address updated successfully.", updatedAddress);
};

/**
 * Delete an address by addressId (user-facing)
 * @route DELETE /api/v1/user/addresses/:addressId
 */
export const deleteUserAddress = async (req: Request, res: Response) => {
  const { addressId } = req.params;
  if (!mongoose.Types.ObjectId.isValid(addressId)) {
    return respond(res, 400, "Invalid addressId");
  }
  const deleted = await userAddressService.deleteAddress(addressId);
  if (!deleted) {
    return respond(res, 404, "Address not found");
  }
  respond(res, 200, "Address deleted successfully.", deleted);
};
