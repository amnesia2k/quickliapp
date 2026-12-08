import { Router } from "express";
import {
  createWaitlistUser,
  getWaitlistUsers,
  getWaitlistUserById,
  updateWaitlistUser,
  deleteWaitlistUser,
} from "../controllers/waitlist.controller";

const router = Router();

// Create a new waitlist user
router.post("/", createWaitlistUser);

// Get all waitlist users (with optional pagination)
router.get("/", getWaitlistUsers);

// Get a single waitlist user by ID
router.get("/:id", getWaitlistUserById);

// Update a waitlist user by ID
router.patch("/:id", updateWaitlistUser);

// Delete a waitlist user by ID
router.delete("/:id", deleteWaitlistUser);

export default router;
