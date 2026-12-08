import { Request, Response } from "express";
import UserWalletService from "../../services/users/userwallet.service";
import respond from "../../utils/respond";

/**
 * Get wallet for a user (user-facing)
 * @route GET /api/v1/user/wallet
 */
export const getWallet = async (req: Request, res: Response) => {
  const userId = req.user._id;
  const wallet = await UserWalletService.getWallet(userId);
  respond(res, 200, "Wallet fetched successfully.", wallet);
};

/**
 * Top up wallet (user-facing)
 * @route POST /api/v1/user/wallet/topup
 */
export const initiateWalletDeposit = async (req: Request, res: Response) => {
  const userId = req.user._id;
  const { amount, paymentChannel, cardId } = req.body;
  const result = await UserWalletService.deposit(userId, {
    amount,
    paymentChannel,
    cardId,
  });
  respond(res, 200, "Wallet top-up initiated successfully.", result);
};
