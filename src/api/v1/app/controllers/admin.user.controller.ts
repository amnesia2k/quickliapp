import { Request, Response } from "express";
import AdminUsersService from "../../services/admin/users/admin.users.service";
import respond from "../../utils/respond";

export const listUsers = async (req: Request, res: Response) => {
  const page = req.query.page ? parseInt(req.query.page as string, 10) : 1;
  const limit = req.query.limit ? parseInt(req.query.limit as string, 10) : 20;
  const search =
    typeof req.query.search === "string" ? req.query.search : undefined;
  const location =
    typeof req.query.location === "string" ? req.query.location : undefined;
  const dateJoined =
    typeof req.query.dateJoined === "string" ? req.query.dateJoined : undefined;
  const status = req.query.status as "active" | "inactive" | undefined;

  // Assuming AdminUsersService is properly imported
  const data = await AdminUsersService.listAllUsers({
    page,
    limit,
    search,
    location,
    dateJoined,
    status,
  });
  respond(res, 200, "Users retrieved successfully", data);
};

export const getUserById = async (req: Request, res: Response) => {
  const userId = req.params.userId;

  const data = await AdminUsersService.userInfoById(userId);
  respond(res, 200, "User retrieved successfully", data);
};

export const getUserOrderHistory = async (req: Request, res: Response) => {
  const userId = req.params.userId;
  const options = {
    page: Number(req.query.page) || 1,
    limit: Number(req.query.limit) || 5, // Default limit 5 as requested
  };
  const data = await AdminUsersService.getUserOrderHistory(userId, options);
  respond(res, 200, "User order history retrieved successfully", data);
};

export const getUserReferralData = async (req: Request, res: Response) => {
  const userId = req.params.userId;
  const options = {
    page: Number(req.query.page) || 1,
    limit: Number(req.query.limit) || 5,
  };
  const data = await AdminUsersService.getUserReferrals(userId, options);
  respond(res, 200, "User referral data retrieved successfully", data);
};

export const getUserRewardHistory = async (req: Request, res: Response) => {
  const userId = req.params.userId;
  const options = {
    page: Number(req.query.page) || 1,
    limit: Number(req.query.limit) || 5,
  };
  const data = await AdminUsersService.getUserRewardHistory(userId, options);
  respond(res, 200, "User reward history retrieved successfully", data);
};

export const getUserBadgeProgress = async (req: Request, res: Response) => {
  const userId = req.params.userId;
  const data = await AdminUsersService.getUserBadgeProgress(userId);
  respond(res, 200, "User badge progress retrieved successfully", data);
};

export const toggleInfluencerMode = async (req: Request, res: Response) => {
  const { userId } = req.params;
  const { enabled } = req.body;

  const result = await AdminUsersService.toggleInfluencerMode(userId, enabled);

  respond(res, 200, "Influencer mode updated successfully.", result);
};

export const customizeReferralCode = async (req: Request, res: Response) => {
  const { userId } = req.params;
  const { referralCode } = req.body;

  const result = await AdminUsersService.customizeReferralCode(
    userId,
    referralCode,
  );

  respond(res, 200, "Referral code updated successfully.", result);
};
