import { AggregatePaginateResult, FilterQuery, Types } from "mongoose";
import moment from "moment";
import { ActivityLog, IActivityLog } from "../../../models/ActivityLog.model";
import { buildSearchFilter } from "../../../utils/search/search.filter.util";

import { CustomError } from "../../../utils";
import User from "../../../models/User.model";
import Admin from "../../../models/Admin.model";
import Driver from "../../../models/Driver.model";
import Business from "../../../models/Business.model";
import Order from "../../../models/Order.model";
import Outlet from "../../../models/Outlet.model";
import CacheManager from "../../cache/cache.manager";

class AdminActivityLogService {
  async listActivityLogs(
    params: {
      page?: number;
      limit?: number;
      search?: string;
      role?: string;
      userType?: string;
      userId?: string;
      from?: string;
      to?: string;
    } = {},
  ): Promise<AggregatePaginateResult<IActivityLog>> {
    const {
      page = 1,
      limit = 10,
      search,
      role,
      userType,
      userId,
      from,
      to,
    } = params;

    const query: FilterQuery<IActivityLog> = {};

    // Support both `role` (legacy) and `userType` param names
    const resolvedUserType = userType || role;
    if (resolvedUserType) query.userType = resolvedUserType.toLowerCase();

    if (userId && Types.ObjectId.isValid(userId)) {
      query.userId = new Types.ObjectId(userId);
    }

    if (from || to) {
      query.createdAt = {};
      if (from) query.createdAt.$gte = moment(from).startOf("day").toDate();
      if (to) query.createdAt.$lte = moment(to).endOf("day").toDate();
    }

    if (search) {
      const searchFilter = buildSearchFilter(search, [
        "title",
        "description",
        "event",
      ]);
      Object.assign(query, searchFilter);
    }

    const cacheKey = `activitylogs:list:${JSON.stringify({ page, limit, search, role, userType, userId, from, to })}`;

    const result = await CacheManager.wrap(
      cacheKey,
      () =>
        ActivityLog.paginate(query, { page, limit, sort: { createdAt: -1 } }),
      30,
    );

    const enrichedDocs = await Promise.all(
      result.docs.map(async (doc: any) => {
        const log = doc.toObject ? doc.toObject() : doc;

        let actorName = log.userType; // default
        let actorRole =
          log.userType.charAt(0).toUpperCase() + log.userType.slice(1);

        try {
          if (log.userType === "user") {
            const user = await User.findById(log.userId)
              .select("fullname")
              .lean();
            if (user) actorName = user.fullname;
          } else if (log.userType === "admin") {
            const admin = await Admin.findById(log.userId)
              .select("fullname role")
              .lean();
            if (admin) {
              actorName = admin.fullname;
              actorRole = admin.role || "Admin";
            }
          } else if (log.userType === "driver") {
            const driver = await Driver.findById(log.userId)
              .select("fullname")
              .lean();
            if (driver) actorName = driver.fullname;
          } else if (log.userType === "vendor") {
            const business = await Business.findById(log.userId)
              .select("name")
              .lean();
            if (business) actorName = business.name;
          }
        } catch (e) {
          // Ignore lookup errors
        }

        const module = log.event.split(".")[0] || "System";
        let entity = "-";

        if (log.metadata && typeof log.metadata === "object") {
          if (log.metadata.orderId) entity = `Order`;
          else if (log.metadata.outletId) entity = `Outlet`;
          else if (log.metadata.changes) entity = `Settings Profile`;
        }

        return {
          _id: log._id,
          user: actorName,
          role: actorRole,
          userType: log.userType,
          userId: log.userId,
          action: log.title,
          module,
          entity,
          description: log.description || log.title, // Fallback to title if description is missing
          status: "Success",
          timestamp: log.createdAt,
        };
      }),
    );

    return {
      ...result,
      docs: enrichedDocs,
    } as any;
  }

  async getActivityLogDetails(id: string) {
    return CacheManager.wrap(
      `activitylogs:detail:${id}`,
      () => this._resolveActivityLogDetails(id),
      300,
    );
  }

  private async _resolveActivityLogDetails(id: string) {
    const log = await ActivityLog.findById(id).lean();
    if (!log) {
      throw new CustomError("Activity log not found", 404);
    }

    // 1. Resolve Actor Information
    let actorInformation: any = null;
    if (log.userType === "user") {
      const user = await User.findById(log.userId)
        .select("fullname email phone profilePicture role")
        .lean();
      if (user) actorInformation = { ...user, role: user.role || "Customer" };
    } else if (log.userType === "admin") {
      const admin = await Admin.findById(log.userId)
        .select("fullname email role profilePicture")
        .lean();
      if (admin) actorInformation = admin;
    } else if (log.userType === "driver") {
      const driver = await Driver.findById(log.userId)
        .select("fullname email phone profilePicture")
        .lean();
      if (driver) actorInformation = { ...driver, role: "Driver" };
    } else if (log.userType === "vendor") {
      const business = await Business.findById(log.userId)
        .select("name email phone logo")
        .lean();
      if (business) actorInformation = { ...business, role: "Vendor" };
    }

    if (actorInformation) {
      actorInformation.ip = log.ip ?? null;
      actorInformation.userAgent = log.userAgent ?? null;
    }

    // 2. Format Action Details
    const actionDetails = {
      activityId: log._id,
      action: log.title,
      status: "Success",
      module: log.event.split(".")[0] || "System",
      timestamp: log.createdAt,
      description: log.description,
      ...(typeof log.metadata === "object" && log.metadata !== null
        ? log.metadata
        : {}), // Spread existing metadata (e.g. changes, rating)
    };

    // 3. Resolve Entity Information
    let entityInformation: any = null;
    if (log.metadata && typeof log.metadata === "object") {
      if (log.metadata.orderId) {
        const order = await Order.findById(log.metadata.orderId).lean();
        if (order) {
          entityInformation = {
            name: "Order",
            id: order.orderId || String(order._id),
            amount: order.payment?.amount,
            status: order.status,
          };
        }
      } else if (log.metadata.outletId) {
        const outlet = await Outlet.findById(log.metadata.outletId).lean();
        if (outlet) {
          entityInformation = {
            name: outlet.name,
            id: String(outlet._id),
            address: outlet.location?.address,
          };
        }
      }
    }

    return {
      log,
      actorInformation,
      actionDetails,
      entityInformation,
    };
  }
}

const activityLogService = new AdminActivityLogService();
export default activityLogService;
