import SupportMessage, {
  ISupportMessage,
} from "../../models/SupportMessage.model";
import SupportTicket, {
  ISupportTicket,
} from "../../models/SupportTicket.model";
import mongoose from "mongoose";
import { CustomError } from "../../utils";
import { BaseServiceModel } from "../../utils/base";
import type { PipelineStage } from "mongoose";
import { buildSearchFilter } from "../../utils/search/search.filter.util";
import supportEmitter, {
  SupportEvents,
} from "../../events/support/support.event";
import User from "../../models/User.model";
import Driver from "../../models/Driver.model";
import Business from "../../models/Business.model";
import Order from "../../models/Order.model";
import Transaction from "../../models/Transactions.model";
import CacheManager from "../cache/cache.manager";

type SenderType = "user" | "rider" | "outlet" | "admin" | "customer";
type TicketCategory = "payout" | "order" | "delivery" | "account" | "other";
type TicketPriority = "low" | "medium" | "high";
type TicketStatus = "open" | "in_progress" | "resolved" | "closed";

interface CreateTicketData {
  senderId: string;
  senderType: SenderType;
  category: TicketCategory;
  subject: string;
  description?: string;
  priority?: TicketPriority;
}

interface UpdateTicketData {
  status?: TicketStatus;
  priority?: TicketPriority;
  category?: TicketCategory;
  subject?: string;
  description?: string;
}

interface GetUserTicketsDto {
  senderId: string;
  senderType: SenderType;
  page?: number;
  limit?: number;
  sort?: "asc" | "desc" | string;
}

class SupportService extends BaseServiceModel<ISupportTicket> {
  static Model = SupportTicket;

  // Helpers
  private validateTicketId(ticketId: string) {
    if (!ticketId || !mongoose.Types.ObjectId.isValid(ticketId)) {
      throw new CustomError("Invalid ticket ID", 400);
    }
  }

  private async findTicketById(ticketId: string): Promise<ISupportTicket> {
    this.validateTicketId(ticketId);
    const ticket = await SupportTicket.findById(ticketId);
    if (!ticket) throw new CustomError("Ticket not found", 404);
    return ticket;
  }

  private async findUserTicket(
    ticketId: string,
    senderId: string,
    senderType: SenderType,
  ): Promise<ISupportTicket> {
    this.validateTicketId(ticketId);
    const ticket = await SupportTicket.findOne({
      _id: ticketId,
      senderId,
      senderType,
    });
    if (!ticket)
      throw new CustomError("Ticket not found or access denied", 404);
    return ticket;
  }

  private async findOpenTicket(senderId: string, senderType: SenderType) {
    return SupportTicket.findOne({
      senderId,
      senderType,
      status: { $in: ["open", "in_progress"] },
    }).sort({ createdAt: -1 });
  }

  private async countOpenTickets(senderId: string, senderType: SenderType) {
    return SupportTicket.countDocuments({
      senderId,
      senderType,
      status: { $in: ["open", "in_progress"] },
    });
  }

  // USER/OUTLET: Create new ticket
  async createTicket(data: CreateTicketData): Promise<ISupportTicket> {
    const openTickets = await this.countOpenTickets(
      data.senderId,
      data.senderType,
    );
    if (openTickets >= 3) {
      throw new CustomError(
        `You can't open a new ticket at this period.`, // "You can only open a new ticket when the previous one is closed or resolved.",
        400,
      );
    }

    const ticket = await SupportTicket.create({
      ...data,
      status: "open",
      priority: data.priority || "medium",
    });

    supportEmitter.emit(SupportEvents.TICKET_CREATED, ticket);

    return ticket;
  }

  // USER/OUTLET: Send message (creates ticket if needed)
  async sendOrCreateMessage(
    senderId: string,
    senderType: SenderType,
    message: string,
  ): Promise<{
    ticket: ISupportTicket;
    message: ISupportMessage;
    isNewTicket: boolean;
  }> {
    const trimmedMessage = message?.trim();
    if (!trimmedMessage) throw new CustomError("Message cannot be empty", 400);

    // Check for existing open/in_progress ticket
    let ticket = await this.findOpenTicket(senderId, senderType);
    let isNewTicket = false;

    if (!ticket) {
      // Create new ticket only if no open ticket exists
      ticket = await SupportTicket.create({
        senderId,
        senderType,
        status: "open",
        priority: "medium",
        category: "other",
        subject: trimmedMessage.substring(0, 100), // Use first 100 chars as subject
      });
      isNewTicket = true;
    }

    // Create message
    const supportMessage = await SupportMessage.create({
      ticketId: ticket._id,
      senderType,
      senderId,
      message: trimmedMessage,
      seen: false,
    });

    if (isNewTicket) {
      supportEmitter.emit(SupportEvents.TICKET_CREATED, ticket);
    }

    return {
      ticket,
      message: supportMessage,
      isNewTicket,
    };
  }

  // USER/OUTLET: Reply to a specific ticket
  async sendMessageToTicketByID(
    ticketId: string,
    senderId: string,
    senderType: SenderType,
    message: string,
  ): Promise<ISupportMessage> {
    const ticket = await this.findUserTicket(ticketId, senderId, senderType);

    if (ticket.status === "closed") {
      throw new CustomError(
        "This ticket is closed. Please create a new ticket for your inquiry.",
        400,
      );
    }

    if (ticket.status === "resolved") {
      throw new CustomError(
        "This ticket is resolved. Please create a new ticket if you have a new issue.",
        400,
      );
    }

    const trimmedMessage = message?.trim();
    if (!trimmedMessage) throw new CustomError("Message cannot be empty", 400);

    return SupportMessage.create({
      ticketId: ticket._id,
      senderType,
      senderId,
      message: trimmedMessage,
      seen: false,
    });
  }

  // USER/OUTLET: Get all tickets
  public async getUserTickets(params: GetUserTicketsDto) {
    const { senderId, senderType, page = 1, limit = 10, sort } = params;

    const aggregationPipeline = SupportTicket.aggregate([
      {
        $match: {
          senderId:
            typeof senderId === "string"
              ? new mongoose.Types.ObjectId(senderId)
              : senderId,
          senderType,
        },
      },
      {
        $lookup: {
          from: "supportmessages",
          localField: "_id",
          foreignField: "ticketId",
          as: "lastMessage",
          pipeline: [{ $sort: { createdAt: -1 } }, { $limit: 1 }],
        },
      },
      {
        $addFields: {
          lastMessage: { $arrayElemAt: ["$lastMessage", 0] },
        },
      },
      {
        $project: {
          __v: 0,
        },
      },
    ]);

    const options = { page, limit, sort };

    const paginatedResults = await SupportTicket.aggregatePaginate(
      aggregationPipeline,
      options,
    );

    return paginatedResults;
  }

  // USER/OUTLET: Get single ticket with all conversation
  async getTicketWithMessages(
    ticketId: string,
    senderId: string,
    senderType: SenderType,
  ): Promise<{ ticket: ISupportTicket; messages: ISupportMessage[] }> {
    const ticket = await this.findUserTicket(ticketId, senderId, senderType);
    const messages = await SupportMessage.find({ ticketId }).sort({
      createdAt: 1,
    });
    return { ticket, messages };
  }

  // Aggregation pipeline stages for ticket filtering
  private buildTicketFilterStages(query: {
    senderType?: "user" | "rider" | "outlet" | "admin" | "customer";
    category?: "payout" | "order" | "delivery" | "account" | "other";
    subject?: string;
    description?: string;
    status?: "open" | "in_progress" | "resolved" | "closed";
    priority?: "low" | "medium" | "high";
    senderId?: string;
    search?: string;
  }): any[] {
    const filterStages: any[] = [];

    if (query.senderId) {
      filterStages.push({
        $match: {
          senderId:
            typeof query.senderId === "string"
              ? new mongoose.Types.ObjectId(query.senderId)
              : query.senderId,
        },
      });
    }

    if (query.senderType) {
      filterStages.push({
        $match: { senderType: query.senderType },
      });
    }

    if (query.category) {
      filterStages.push({
        $match: { category: query.category },
      });
    }

    if (query.status) {
      filterStages.push({
        $match: { status: query.status },
      });
    }

    if (query.priority) {
      filterStages.push({
        $match: { priority: query.priority },
      });
    }

    if (query.subject) {
      filterStages.push({
        $match: {
          subject: { $regex: query.subject, $options: "i" },
        },
      });
    }

    if (query.description) {
      filterStages.push({
        $match: {
          description: { $regex: query.description, $options: "i" },
        },
      });
    }

    const searchFilter = buildSearchFilter(query, ["subject", "description"]);
    if (searchFilter) {
      filterStages.push({ $match: searchFilter });
    }

    // Add last message info
    filterStages.push({
      $lookup: {
        from: "supportmessages",
        localField: "_id",
        foreignField: "ticketId",
        as: "lastMessage",
        pipeline: [{ $sort: { createdAt: -1 } }, { $limit: 1 }],
      },
    });

    filterStages.push({
      $addFields: {
        lastMessage: { $arrayElemAt: ["$lastMessage", 0] },
      },
    });

    filterStages.push({
      $project: {
        __v: 0,
      },
    });

    return filterStages;
  }

  // ADMIN: Get all tickets with filters
  public async getAllTickets(params?: {
    senderType?: "user" | "rider" | "outlet" | "admin" | "customer";
    category?: "payout" | "order" | "delivery" | "account" | "other";
    subject?: string;
    description?: string;
    status?: "open" | "in_progress" | "resolved" | "closed";
    priority?: "low" | "medium" | "high";
    senderId?: string;
    page?: number;
    limit?: number;
    sort?: "asc" | "desc" | string;
    search?: string;
  }) {
    const filterStages = this.buildTicketFilterStages(params || {});

    const options = {
      sort: params?.sort === "asc" ? {} : { createdAt: -1 },
      page: params?.page ?? 1,
      limit: params?.limit ?? 20,
    };

    const aggregationPipeline = SupportTicket.aggregate(filterStages);
    const paginatedResults = await SupportTicket.aggregatePaginate(
      aggregationPipeline,
      options,
    );

    return {
      status: "success",
      data: paginatedResults,
    };
  }

  // ADMIN: Get ticket by ID with messages
  async getTicketIdWithMessages(ticketId: string) {
    const ticket = await this.findTicketById(ticketId);
    const messages = await SupportMessage.find({ ticketId }).sort({
      createdAt: 1,
    });
    const userInfo = await this.resolveUserInfo(ticket);
    return { ticket, messages, userInfo };
  }

  // ADMIN: Resolve user & order details for a support ticket
  private async resolveUserInfo(ticket: ISupportTicket): Promise<{
    name: string | null;
    userType: string | null;
    userId: string | null;
    orderId: string | null;
    amount: number | null;
    paymentStatus: string | null;
    transactionId: string | null;
  }> {
    const cacheKey = `support:ticket:userInfo:${ticket._id}`;

    return CacheManager.wrap(
      cacheKey,
      async () => {
        const senderId = ticket.senderId;
        const senderType = ticket.senderType;

        let name: string | null = null;
        let userType: string | null = senderType;
        const userId: string | null = senderId ? String(senderId) : null;

        try {
          if (senderType === "user" || senderType === "customer") {
            const user = await User.findById(senderId)
              .select("fullname")
              .lean();
            name = user?.fullname ?? null;
            userType = "Customer";
          } else if (senderType === "rider") {
            const driver = await Driver.findById(senderId)
              .select("fullname")
              .lean();
            name = driver?.fullname ?? null;
            userType = "Rider";
          } else if (senderType === "outlet") {
            const biz = await Business.findById(senderId).select("name").lean();
            name = biz?.name ?? null;
            userType = "Vendor";
          }
        } catch {
          // Ignore lookup errors
        }

        // Attempt to find the most recent order for this sender
        let orderId: string | null = null;
        let amount: number | null = null;
        let paymentStatus: string | null = null;
        let transactionId: string | null = null;

        try {
          let orderQuery: any = null;

          if (senderType === "user" || senderType === "customer") {
            orderQuery = { userId: senderId };
          } else if (senderType === "outlet") {
            orderQuery = { businessId: senderId };
          }
          // Riders don't have direct orders — leave order fields null

          if (orderQuery) {
            const order = await Order.findOne(orderQuery)
              .sort({ createdAt: -1 })
              .select("orderId payment transactionId")
              .lean();

            if (order) {
              orderId = order.orderId || String(order._id);
              amount = order.payment?.amount ?? null;
              paymentStatus = order.payment?.status ?? null;

              // Resolve human-readable transaction reference
              if (order.transactionId) {
                const tx = await Transaction.findById(order.transactionId)
                  .select("reference")
                  .lean();
                transactionId = tx?.reference ?? null;
              }
            }
          }
        } catch {
          // Ignore order lookup errors — return nulls
        }

        return {
          name,
          userType,
          userId,
          orderId,
          amount,
          paymentStatus,
          transactionId,
        };
      },
      300, // 5 minutes
    );
  }

  // ADMIN: Reply to ticket
  async replyToTicket(
    ticketId: string,
    senderId: string,
    senderType: "admin",
    messageText: string,
  ): Promise<{ ticket: ISupportTicket; message: ISupportMessage }> {
    const ticket = await this.findTicketById(ticketId);
    const trimmedMessage = messageText?.trim();
    if (!trimmedMessage) throw new CustomError("Message cannot be empty", 400);

    if (ticket.status === "closed") {
      throw new CustomError(
        "Cannot reply to a closed ticket. Please reopen it first.",
        400,
      );
    }

    // Update ticket status when admin replies
    if (ticket.status === "open" || ticket.status === "resolved") {
      ticket.status = "in_progress";
      await ticket.save();
    }

    const message = await SupportMessage.create({
      ticketId: ticket._id,
      senderType,
      senderId,
      message: trimmedMessage,
      seen: false,
    });

    return { ticket, message };
  }

  // ADMIN: Update ticket details
  async updateTicket(
    ticketId: string,
    data: UpdateTicketData,
  ): Promise<ISupportTicket> {
    this.validateTicketId(ticketId);

    const ticket = await SupportTicket.findById(ticketId);
    if (!ticket) throw new CustomError("Ticket not found", 404);

    if (data.status) ticket.status = data.status;
    if (data.priority) ticket.priority = data.priority;
    if (data.category) ticket.category = data.category;
    if (data.subject) ticket.subject = data.subject;
    if (data.description) ticket.description = data.description;

    await ticket.save();

    return ticket;
  }

  // ADMIN: Get all messages for a ticket
  async getTicketMessages(ticketId: string): Promise<ISupportMessage[]> {
    await this.findTicketById(ticketId);
    return SupportMessage.find({ ticketId }).sort({ createdAt: 1 });
  }

  // USER/OUTLET: Check if user has open ticket
  // async hasOpenTicket(
  //   senderId: string,
  //   senderType: SenderType
  // ): Promise<{ hasOpen: boolean; ticket: ISupportTicket | null }> {
  //   const ticket = await this.findOpenTicket(senderId, senderType);
  //   return {
  //     hasOpen: !!ticket,
  //     ticket: ticket || null
  //   };
  // }
}

const supportService = new SupportService();
export default supportService;
