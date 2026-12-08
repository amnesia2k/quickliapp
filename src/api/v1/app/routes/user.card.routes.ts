import { Router } from "express";
import {
  getUserCards,
  setUserDefaultCard,
  deleteUserCard,
} from "../controllers/user.cards.controller";
import {
  validateGetUserCards,
  validateSetUserDefaultCard,
  validateDeleteUserCard,
} from "../../utils/validators/user.card.validator";

const router = Router();

/**
 * @route GET /api/v1/user/cards
 * @desc Get all cards for the authenticated user
 */
router.get("/", validateGetUserCards, getUserCards);

/**
 * @route PATCH /api/v1/user/cards/:cardId/default
 * @desc Set a card as default for the user
 */
router.patch(
  "/:cardId/default",
  validateSetUserDefaultCard,
  setUserDefaultCard,
);

/**
 * @route DELETE /api/v1/user/cards/:cardId
 * @desc Delete a card by cardId
 */
router.delete("/:cardId", validateDeleteUserCard, deleteUserCard);

export default router;
