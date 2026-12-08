import { Router } from "express";
import {
  createContactMessage,
  getContactMessages,
  getContactMessage,
  updateContactMessage,
  deleteContactMessage,
} from "../controllers/contactus.controller";

const router = Router();

// Create a new contact message (user-facing)
router.post("/", createContactMessage);

// Get all contact messages (admin)
router.get("/", getContactMessages);

// Get a single contact message by messageId (admin)
router.get("/:messageId", getContactMessage);

// Update a contact message by messageId (admin)
router.patch("/:messageId", updateContactMessage);

// Delete a contact message by messageId (admin)
router.delete("/:messageId", deleteContactMessage);

export default router;
