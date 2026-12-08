import { Request, Response } from "express";
import ContactUsService from "../../services/contactus/contactus.service";
import respond from "../../utils/respond";
import mongoose from "mongoose";

/**
 * Create a new contact message
 * @route POST /api/v1/contactus
 */
export const createContactMessage = async (req: Request, res: Response) => {
  try {
    const message = await ContactUsService.createContactMessage(req.body);
    respond(res, 201, "Contact message created successfully.", message);
  } catch (error: any) {
    respond(res, 400, error.message || "Failed to create contact message");
  }
};

/**
 * Get all contact messages (admin)
 * @route GET /api/v1/contactus
 */
export const getContactMessages = async (req: Request, res: Response) => {
  try {
    // Optionally support pagination via query params
    const { page, limit, ...query } = req.query;
    const options: any = {};
    if (page && limit) {
      options.paginate = {
        page: Number(page),
        limit: Number(limit),
      };
    }
    const messages = await ContactUsService.getContactMessages(query, options);
    respond(res, 200, "Contact messages fetched successfully.", messages);
  } catch (error: any) {
    respond(res, 400, error.message || "Failed to fetch contact messages");
  }
};

/**
 * Get a single contact message by ID (admin)
 * @route GET /api/v1/contactus/:messageId
 */
export const getContactMessage = async (req: Request, res: Response) => {
  const { messageId } = req.params;
  if (!mongoose.Types.ObjectId.isValid(messageId)) {
    return respond(res, 400, "Invalid messageId");
  }
  const message = await ContactUsService.getContactMessageById(messageId);
  if (!message) {
    return respond(res, 404, "Contact message not found");
  }
  respond(res, 200, "Contact message fetched successfully.", message);
};

/**
 * Update a contact message by ID (admin)
 * @route PATCH /api/v1/contactus/:messageId
 */
export const updateContactMessage = async (req: Request, res: Response) => {
  const { messageId } = req.params;
  if (!mongoose.Types.ObjectId.isValid(messageId)) {
    return respond(res, 400, "Invalid messageId");
  }
  const updated = await ContactUsService.updateContactMessage(
    messageId,
    req.body,
  );
  if (!updated) {
    return respond(res, 404, "Contact message not found");
  }
  respond(res, 200, "Contact message updated successfully.", updated);
};

/**
 * Delete a contact message by ID (admin)
 * @route DELETE /api/v1/contactus/:messageId
 */
export const deleteContactMessage = async (req: Request, res: Response) => {
  const { messageId } = req.params;
  if (!mongoose.Types.ObjectId.isValid(messageId)) {
    return respond(res, 400, "Invalid messageId");
  }
  const deleted = await ContactUsService.deleteContactMessage(messageId);
  if (!deleted) {
    return respond(res, 404, "Contact message not found");
  }
  respond(res, 200, "Contact message deleted successfully.", deleted);
};
