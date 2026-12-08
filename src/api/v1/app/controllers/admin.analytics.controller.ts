import { Request, Response } from "express";
import AdminAnalyticService, {
  AdminAnalyticsPeriod,
} from "../../services/admin/analytics/admin.analytics.service";
import respond from "../../utils/respond";

export const getMetrics = async (req: Request, res: Response) => {
  const period = req.query.period as AdminAnalyticsPeriod | undefined;
  const metrics = await AdminAnalyticService.getMetrics(period);
  return respond(res, 200, "Metrics retrieved successfully", metrics);
};

export const getPerformance = async (req: Request, res: Response) => {
  const period = req.query.period as AdminAnalyticsPeriod | undefined;
  const performance = await AdminAnalyticService.getPerformance(period);
  return respond(res, 200, "Performance retrieved successfully", performance);
};

export const getRevenue = async (req: Request, res: Response) => {
  const period = req.query.period as AdminAnalyticsPeriod | undefined;
  const revenue = await AdminAnalyticService.getRevenue(period);
  return respond(res, 200, "Revenue retrieved successfully", revenue);
};

export const getCustomerInsight = async (req: Request, res: Response) => {
  const period = req.query.period as AdminAnalyticsPeriod | undefined;
  const insights = await AdminAnalyticService.getCustomerInsight(period);
  return respond(
    res,
    200,
    "Customer insights retrieved successfully",
    insights,
  );
};

export const getDeliveryPerformance = async (req: Request, res: Response) => {
  const period = req.query.period as AdminAnalyticsPeriod | undefined;
  const performance = await AdminAnalyticService.getDeliveryPerformance(period);
  return respond(
    res,
    200,
    "Delivery performance retrieved successfully",
    performance,
  );
};

export const exportAnalytics = async (req: Request, res: Response) => {
  const period = req.query.period as AdminAnalyticsPeriod | undefined;
  const result = await AdminAnalyticService.exportAnalytics(period);

  res.setHeader("Content-Type", "text/csv");
  res.setHeader(
    "Content-Disposition",
    `attachment; filename=${result.filename}`,
  );
  return res.status(200).send(result.csv);
};
