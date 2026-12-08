import ContactMessage, {
  IContactMessage,
} from "@/api/v1/models/ContactMessage.model";

export interface CreateContactMessageDto {
  fullName: string;
  email?: string;
  phoneNumber?: string;
  message: string;
}

export interface UpdateContactMessageDto {
  fullName?: string;
  email?: string;
  phoneNumber?: string;
  message?: string;
}

class ContactUsServiceImpl {
  static Model = ContactMessage;

  async createContactMessage(
    data: CreateContactMessageDto,
  ): Promise<IContactMessage> {
    const message = await ContactMessage.create(data);
    return message;
  }

  async getContactMessages(query: any = {}, options: any = {}) {
    // Paginate or find all messages
    if (options.paginate) {
      return ContactMessage.paginate(query, options.paginate);
    }
    return ContactMessage.find(query).sort({ createdAt: -1 });
  }

  async getContactMessageById(messageId: string) {
    return ContactMessage.findById(messageId);
  }

  async updateContactMessage(messageId: string, data: UpdateContactMessageDto) {
    return ContactMessage.findByIdAndUpdate(messageId, data, { new: true });
  }

  async deleteContactMessage(messageId: string) {
    return ContactMessage.findByIdAndDelete(messageId);
  }
}

const ContactUsService = new ContactUsServiceImpl();
export default ContactUsService;
