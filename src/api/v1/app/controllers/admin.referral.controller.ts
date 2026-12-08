import { Request, Response } from "express";
import AdminReferralService from "@/api/v1/services/admin/referral/admin.referral.service";
import respond from "@/api/v1/utils/respond";

export const listAllReferrals = async (req: Request, res: Response) => {
  const query = {
    page: Number(req.query.page) || 1,
    limit: Number(req.query.limit) || 10,
    type: req.query.type,
    status: req.query.status,
  };

  const data = await AdminReferralService.listAllReferrals(query);
  respond(res, 200, "Referrals retrieved successfully", data);
};

export const getReferralDetails = async (req: Request, res: Response) => {
  const { id } = req.params;
  const section = (req.query.section as string) || "overview";

  const data = await AdminReferralService.getReferralDetails(id, section);
  respond(res, 200, `Referral ${section} retrieved successfully`, data);
};

export const exportReferralsAsCSV = async (req: Request, res: Response) => {
  const query = {
    type: req.query.type,
    status: req.query.status,
  };

  const { csv, filename } =
    await AdminReferralService.exportReferralsAsCSV(query);
  res.setHeader("Content-Type", "text/csv");
  res.setHeader("Content-Disposition", `attachment; filename="${filename}"`);
  res.status(200).send(csv);
};

export const getReferralMetrics = async (req: Request, res: Response) => {
  const data = await AdminReferralService.getReferralMetrics();
  respond(res, 200, "Referral metrics retrieved successfully", data);
};

export const getRecentActivity = async (req: Request, res: Response) => {
  const query = {
    user: req.query.user as string,
    status: req.query.status as string,
    page: Number(req.query.page) || 1,
    limit: Number(req.query.limit) || 10,
  };
  const data = await AdminReferralService.getRecentActivity(query);
  respond(res, 200, "Recent referral activity retrieved successfully", data);
};

export const getReferralTrends = async (req: Request, res: Response) => {
  const data = await AdminReferralService.getReferralTrends();
  respond(res, 200, "Referral trends retrieved successfully", data);
};

export const getMonthlyRevenue = async (req: Request, res: Response) => {
  const data = await AdminReferralService.getMonthlyRevenue();
  respond(res, 200, "Monthly referral revenue retrieved successfully", data);
};

export const getAnalyticsMetrics = async (req: Request, res: Response) => {
  const data = await AdminReferralService.getReferralAnalyticsMetrics();
  respond(res, 200, "Referral analytics metrics retrieved successfully", data);
};

export const getAnalyticsUserPerformance = async (
  req: Request,
  res: Response,
) => {
  const data = await AdminReferralService.getReferralAnalyticsUserPerformance();
  respond(
    res,
    200,
    "Referral analytics user performance retrieved successfully",
    data,
  );
};

export const getAnalyticsLeaderboard = async (req: Request, res: Response) => {
  const data = await AdminReferralService.getReferralAnalyticsLeaderboard();
  respond(
    res,
    200,
    "Referral analytics leaderboard retrieved successfully",
    data,
  );
};

export const getAnalyticsCharts = async (req: Request, res: Response) => {
  const data = await AdminReferralService.analyticsCharts();
  respond(res, 200, "Referral analytics charts retrieved successfully", data);
};

export const listPrograms = async (req: Request, res: Response) => {
  const data = await AdminReferralService.listPrograms();
  respond(res, 200, "Referral programs retrieved successfully", data);
};

export const getProgramDetails = async (req: Request, res: Response) => {
  const { user, section } = req.query;
  const query = {
    page: Number(req.query.page) || 1,
    limit: Number(req.query.limit) || 10,
  };

  const data = await AdminReferralService.getProgramDetails(
    user as string,
    section as string,
    query,
  );
  respond(
    res,
    200,
    `Program ${section || "overview"} retrieved successfully`,
    data,
  );
};
