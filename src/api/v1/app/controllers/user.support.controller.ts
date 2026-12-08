import { Request, Response } from "express";
import supportService from "../../services/support/support.service";
import respond from "../../utils/respond";

// Create new ticket
export const createTicket = async (req: Request, res: Response) => {
  const { category, subject, description, priority } = req.body;
  const senderId = req.user._id;
  const senderType = "user";

  const ticket = await supportService.createTicket({
    senderId,
    senderType,
    category,
    subject,
    description,
    priority,
  });

  respond(res, 201, "Ticket created successfully", {
    ticket,
    ticketId: ticket._id,
  });
};

// Send message (creates ticket if needed)
export const sendMessage = async (req: Request, res: Response) => {
  const { message } = req.body;
  const senderId = req.user._id;
  const senderType = "user";

  const result = await supportService.sendOrCreateMessage(
    senderId,
    senderType,
    message,
  );

  respond(
    res,
    201,
    result.isNewTicket
      ? "New ticket created and message sent"
      : "Message sent successfully",
    {
      ticketId: result.ticket._id,
      ticket: result.ticket,
      message: result.message,
      isNewTicket: result.isNewTicket,
    },
  );
};

// Send message to a specific ticket
export const sendMessageToTicketByID = async (req: Request, res: Response) => {
  const { ticketId } = req.params;
  const { message } = req.body;
  const senderId = req.user._id;
  const senderType = "user";

  const newMessage = await supportService.sendMessageToTicketByID(
    ticketId,
    senderId,
    senderType,
    message,
  );

  respond(res, 201, "Message sent successfully", {
    message: newMessage,
    ticketId,
  });
};

// Get all tickets for user
export const getAllUserTickets = async (req: Request, res: Response) => {
  const senderId = req.user._id;
  const senderType = "user";
  const { page, limit, sort } = req.query;

  const tickets = await supportService.getUserTickets({
    senderId,
    senderType,
    page: page ? Number(page) : 1,
    limit: limit ? Number(limit) : 20,
    sort: sort ? JSON.parse(sort as string) : { createdAt: -1 },
  });

  respond(res, 200, "Tickets retrieved successfully", tickets);
};

// Get single ticket with messages
export const getTicketWithMessages = async (req: Request, res: Response) => {
  const { ticketId } = req.params;
  const senderId = req.user._id;
  const senderType = "user";

  const result = await supportService.getTicketWithMessages(
    ticketId,
    senderId,
    senderType,
  );

  respond(res, 200, "Ticket retrieved successfully", result);
};

// Check if user has open ticket
// export const checkOpenTicket = async (req: Request, res: Response) => {
//   const senderId = req.user._id;
//   const senderType = "user";

//   const result = await supportService.hasOpenTicket(senderId, senderType);

//   respond(res, 200, "Ticket status retrieved", result);
// };
