import Card, { ICard } from "@/api/v1/models/Card.model";
import { BaseServiceModel } from "../../utils/base";

/**
 * DTO for creating a card
 */
export interface CreateCardDto {
  userId?: ICard["userId"];
  authorizationCode: string;
  email?: string;
  bin: string;
  last4: string;
  expMonth: string;
  expYear: string;
  channel: string;
  cardType: string;
  bank: string;
  countryCode: string;
  brand: string;
  signature: string;
  accountName?: string | null;
  receiverBankAccountNumber?: string | null;
  receiverBank?: string | null;
}

/**
 * DTO for updating a card
 */
export interface UpdateCardDto {
  expMonth?: string;
  expYear?: string;
  channel?: string;
  cardType?: string;
  bank?: string;
  countryCode?: string;
  brand?: string;
  signature?: string;
  accountName?: string | null;
  receiverBankAccountNumber?: string | null;
  receiverBank?: string | null;
}

class CardServiceImpl extends BaseServiceModel<ICard> {
  static Model = Card;

  async createCard(data: CreateCardDto): Promise<ICard> {
    // Prevent duplicate authorizationCode for the same user
    const exists = await Card.findOne({
      authorizationCode: data.authorizationCode,
      userId: data.userId,
    });
    if (exists) return exists;
    const card = await Card.create(data);
    return card;
  }

  async createCardFromRaw(data: any) {
    const card = this.cardMapper(data);
    const foundCard = await Card.findOne({
      userId: card.userId,
      authorizationCode: card.authorizationCode,
    });
    if (foundCard) {
      return;
    }
    return await this.createCard(card);
  }

  async getCardsByUser(userId: string) {
    return Card.find({ userId }).sort({ createdAt: -1 });
  }

  async getCardById(cardId: string) {
    return Card.findById(cardId);
  }

  // NOt for routes...
  async updateCard(cardId: string, data: UpdateCardDto) {
    return Card.findByIdAndUpdate(cardId, data, { new: true });
  }

  /**
   * Set a card as default for a user.
   * Unsets any previous default card for the user, then sets the specified card as default.
   * @param userId - The user's ID
   * @param cardId - The card's ID to set as default
   * @returns The updated card document, or null if not found
   */
  async setUserDefaultCard(userId: string, cardId: string) {
    // Unset previous default cards for this user
    await Card.updateMany(
      { userId, isDefault: true },
      { $set: { isDefault: false } },
    );

    // Set the selected card as default
    const updatedCard = await Card.findByIdAndUpdate(
      cardId,
      { isDefault: true },
      { new: true },
    );

    return updatedCard;
  }

  async deleteCard(cardId: string) {
    return Card.findByIdAndDelete(cardId);
  }

  // /**
  //  * Initiates a card setup by generating a payment link for a zero-value card authorization.
  //  * This uses the checkout card payment link generation logic from cart.service.ts.
  //  * @param userId - The user's ID
  //  * @param email - The user's email address
  //  * @returns The payment link and reference for card setup
  //  */
  // async initiateCardSetup(userId: string, email: string) {
  //   // Generate a unique reference for the card setup
  //   const reference = `card-setup-${getReference()}`;

  //   // Prepare payment metadata for card setup
  //   const paymentMetadata = {
  //     userId,
  //     paymentEvent: PaymentEvents.cardSetup,
  //     custom_fields: [
  //       {
  //         display_name: "Card Setup",
  //         variable_name: "card_setup",
  //         value: "true",
  //       },
  //       {
  //         display_name: "User ID",
  //         variable_name: "user_id",
  //         value: userId,
  //       },
  //       {
  //         display_name: "Reference",
  //         variable_name: "reference",
  //         value: reference,
  //       },
  //     ],
  //   };

  //   // Generate a payment link for a zero-value transaction (for card authorization)
  //   const paymentLink = await paystackService.transaction.initialize({
  //     amount: "100", // Paystack requires a minimum of 100 kobo (₦1) for card authorization
  //     email,
  //     metadata: paymentMetadata,
  //     reference,
  //     channels: ["card"],
  //   });

  //   return {
  //     provider: "paystack",
  //     link: paymentLink.data?.authorization_url,
  //     reference: paymentLink.data?.reference,
  //     data: paymentLink.data,
  //     status: "pending",
  //   };
  // }

  cardMapper(input: any) {
    return {
      userId: input?.userId,
      authorizationCode: input.authorization_code,
      email: input?.email,
      bin: input.bin,
      last4: input.last4,
      expMonth: input.exp_month,
      expYear: input.exp_year,
      channel: input.channel,
      cardType: input.card_type,
      bank: input.bank,
      countryCode: input.country_code,
      brand: input.brand,
      signature: input.signature,
      accountName: input.account_name,
      receiverBankAccountNumber: input.receiver_bank_account_number,
      receiverBank: input.receiver_bank,
    } as ICard;
  }
}

const CardService = new CardServiceImpl();
export default CardService;
