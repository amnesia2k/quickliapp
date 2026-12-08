import { Request, Response } from "express";
import supportService from "../../services/support/support.service";
import respond from "../../utils/respond";

// Get all tickets with filters
export const getAllTickets = async (req: Request, res: Response) => {
  const {
    senderType,
    category,
    status,
    priority,
    senderId,
    page,
    limit,
    sort,
    search,
  } = req.query;

  const tickets = await supportService.getAllTickets({
    senderType: senderType as any,
    category: category as any,
    status: status as any,
    priority: priority as any,
    senderId: senderId as string,
    page: page ? Number(page) : 1,
    limit: limit ? Number(limit) : 20,
    sort: sort as string,
    search: search as string,
  });

  respond(res, 200, "Tickets retrieved successfully", tickets);
};

// Get single ticket with messages
export const getTicketById = async (req: Request, res: Response) => {
  const { ticketId } = req.params;

  const result = await supportService.getTicketIdWithMessages(ticketId);

  respond(res, 200, "Ticket retrieved successfully", result);
};

// Reply to a ticket
export const replyToTicket = async (req: Request, res: Response) => {
  const { ticketId } = req.params;
  const { message } = req.body;
  const senderId = req.user._id;
  const senderType = "admin";

  const result = await supportService.replyToTicket(
    ticketId,
    senderId,
    senderType,
    message,
  );

  respond(res, 201, "Reply sent successfully", {
    message: result.message,
    ticket: result.ticket,
    ticketId,
  });
};

// Update ticket details
export const updateTicket = async (req: Request, res: Response) => {
  const { ticketId } = req.params;
  const { status, priority, category, subject, description } = req.body;

  const ticket = await supportService.updateTicket(ticketId, {
    status,
    priority,
    category,
    subject,
    description,
  });

  respond(res, 200, "Ticket updated successfully", ticket);
};

// Get all messages for a ticket
export const getTicketMessages = async (req: Request, res: Response) => {
  const { ticketId } = req.params;

  const messages = await supportService.getTicketMessages(ticketId);

  respond(res, 200, "Messages retrieved successfully", messages);
};
