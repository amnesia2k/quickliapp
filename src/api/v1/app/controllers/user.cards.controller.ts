import { Request, Response } from "express";
import CardService from "../../services/card/card.service";
import respond from "../../utils/respond";

/**
 * Get all cards for a user (user-facing).
 * @route GET /api/v1/user/cards
 */
export const getUserCards = async (req: Request, res: Response) => {
  const userId = req.user?.id || req.query.userId;
  const cards = await CardService.getCardsByUser(userId);
  respond(res, 200, "Cards fetched successfully.", cards);
};

/**
 * Set a card as default for a user (user-facing)
 * @route PATCH /api/v1/user/cards/:cardId/default
 */
export const setUserDefaultCard = async (req: Request, res: Response) => {
  const userId = req.user?.id || req.body.userId;
  const { cardId } = req.params;

  // Use CardService's setUserDefaultCard method
  const updatedCard = await CardService.setUserDefaultCard(userId, cardId);

  if (!updatedCard) {
    return respond(res, 404, "Card not found");
  }
  respond(res, 200, "Default card set successfully.", updatedCard);
};

/**
 * Delete a card by cardId (user-facing)
 * @route DELETE /api/v1/user/cards/:cardId
 */
export const deleteUserCard = async (req: Request, res: Response) => {
  const { cardId } = req.params;
  const deleted = await CardService.deleteCard(cardId);
  if (!deleted) {
    return respond(res, 404, "Card not found");
  }
  respond(res, 200, "Card deleted successfully.", deleted);
};
