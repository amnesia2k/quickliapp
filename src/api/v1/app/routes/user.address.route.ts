import { Router } from "express";
import {
  getUserAddresses,
  getUserAddress,
  createUserAddress,
  updateUserAddress,
  deleteUserAddress,
} from "../controllers/user.address.controller";
import {
  validateAddressIdParam,
  validateCreateUserAddress,
  validateUpdateUserAddress,
  validateDeleteUserAddress,
} from "../../utils/validators/user.address.validator";

const router = Router();

// Get all addresses for a user (user-facing)
router.get("/", getUserAddresses);

// Get a single address by addressId (user-facing)
router.get("/:addressId", validateAddressIdParam, getUserAddress);

// Create a new address for a user (user-facing)
router.post("/", validateCreateUserAddress, createUserAddress);

// Update an address by addressId (user-facing)
router.patch(
  "/:addressId",
  validateAddressIdParam,
  validateUpdateUserAddress,
  updateUserAddress,
);

// Delete an address by addressId (user-facing)
router.delete("/:addressId", validateDeleteUserAddress, deleteUserAddress);

export default router;
