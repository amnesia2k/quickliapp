import EventEmitter from "node:events";
import User from "../../models/User.model";
import Admin from "../../models/Admin.model";
import Driver from "../../models/Driver.model";
import UserPromotionsService from "../../services/promotions/userpromotions";
import DriverPromotionsService from "../../services/promotions/userpromotions/driver";
import Business from "../../models/Business.model";
import BusinessPromotionsService from "../../services/promotions/userpromotions/business";
import Order from "../../models/Order.model";
import Outlet from "../../models/Outlet.model";
import { ActivityLogsService } from "../../services/activitylogs/activitylogs.service";
import {
  activityLogEvents,
  ActivityLogEventTypes,
} from "../activitylogs/activitylogs.events";
import { IVendor } from "../../models/Vendor.model";
import businessService from "../../services/business/business.service";

class ActivityEmitter extends EventEmitter {}

const activityEvents = new ActivityEmitter();

export enum ActivityEvents {
  SIGNUP = "USER.SIGNUP",
  DRIVER_SIGNUP = "DRIVER.SIGNUP",
  ORDER_COMPLETED = "USER.ORDER.COMPLETED",
  DELIVERY_COMPLETED = "DRIVER.DELIVERY.COMPLETED",
  BUSINESS_SETUP = "BUSINESS.SETUP",
  USER_LOGIN = "USER.LOGIN",
  DRIVER_LOGIN = "DRIVER.LOGIN",
  VENDOR_LOGIN = "VENDOR.LOGIN",
  RIDER_RATING_GIVEN = "DRIVER.RATING.GIVEN",
  OUTLET_RATING_GIVEN = "OUTLET.RATING.GIVEN",
  ORDER_FULFILLED = "VENDOR.ORDER.FULFILLED",
}

export enum AdminEvents {
  SETTINGS_UPDATED = "ADMIN.SETTINGS.UPDATED",
  GENERAL_SETTINGS_UPDATED = "ADMIN.SETTINGS.GENERAL.UPDATED",
  PROMOTION_SETTINGS_UPDATED = "ADMIN.SETTINGS.PROMOTION.UPDATED",
}

export enum SystemEvents {
  SIGNUP = "SIGNUP",
  ORDER_COMPLETED = "ORDER.COMPLETED",
  DELIVERY_COMPLETED = "DELIVERY.COMPLETED",
  RATING_GIVEN = "RATING.GIVEN",
}

activityEvents.on(ActivityEvents.SIGNUP, async (userId) => {
  const user = await User.findById(userId);
  if (!user) return;

  await UserPromotionsService.applyReferral(user, SystemEvents.SIGNUP);
});

activityEvents.on(ActivityEvents.DRIVER_SIGNUP, async (driverId) => {
  const driver = await Driver.findById(driverId);
  if (!driver) return;

  await DriverPromotionsService.applyReferral(driver, SystemEvents.SIGNUP);
});

activityEvents.on(ActivityEvents.BUSINESS_SETUP, async (businessId) => {
  const business = await Business.findById(businessId);
  if (!business) return;

  await BusinessPromotionsService.applyReferral(business, SystemEvents.SIGNUP);
});

activityEvents.on(
  ActivityEvents.ORDER_COMPLETED,
  async ({ userId, orderId }) => {
    const user = await User.findById(userId);
    if (!user) return;

    const order = await Order.findById(orderId).select("payment");
    if (!order) return;

    await UserPromotionsService.applyPassiveReferralReward(
      user,
      SystemEvents.ORDER_COMPLETED,
      { amount: order?.payment.amount },
    );

    await UserPromotionsService.applyReferral(
      user,
      SystemEvents.ORDER_COMPLETED,
    );

    // Log activity for user (powers countOccurrences for milestone checks)
    await ActivityLogsService.logActivity({
      userId: String(user._id),
      userType: "user",
      title: "Completed Order",
      event: SystemEvents.ORDER_COMPLETED,
      metadata: { orderId },
    });

    await UserPromotionsService.addPoint(user, SystemEvents.ORDER_COMPLETED, {
      amount: order?.payment.amount,
    });
  },
);

activityEvents.on(
  ActivityEvents.ORDER_FULFILLED,
  async ({ businessId, orderId }) => {
    const business = await Business.findById(businessId);
    if (!business) return;

    const order = await Order.findById(orderId).select("payment");
    if (!order) return;

    await ActivityLogsService.logActivity({
      userId: String(business._id),
      userType: "vendor",
      title: "Fulfilled Order",
      event: SystemEvents.ORDER_COMPLETED,
      metadata: { orderId },
    });

    await BusinessPromotionsService.addPoint(
      business,
      SystemEvents.ORDER_COMPLETED,
      { amount: order?.payment.amount },
    );

    await BusinessPromotionsService.applyPassiveReferralReward(
      business,
      SystemEvents.ORDER_COMPLETED,
      { amount: order?.payment.amount },
    );

    await BusinessPromotionsService.applyReferral(
      business,
      SystemEvents.ORDER_COMPLETED,
    );

    // Release any pending referral rewards for the business
    await BusinessPromotionsService.releasePendingRewards(businessId);
  },
);

activityEvents.on(ActivityEvents.DELIVERY_COMPLETED, async ({ driverId }) => {
  const driver = await Driver.findById(driverId);
  if (!driver) return;

  // Log activity for driver (powers countOccurrences for 10-delivery, 100-delivery milestones)
  await ActivityLogsService.logActivity({
    userId: String(driver._id),
    userType: "driver",
    title: "Completed Delivery",
    event: SystemEvents.DELIVERY_COMPLETED,
  });

  await DriverPromotionsService.applyPassiveReferralReward(
    driver,
    SystemEvents.DELIVERY_COMPLETED,
  );

  await DriverPromotionsService.applyReferral(
    driver,
    SystemEvents.DELIVERY_COMPLETED,
  );

  await DriverPromotionsService.addPoint(
    driver,
    SystemEvents.DELIVERY_COMPLETED,
  );
});

activityEvents.on(
  ActivityEvents.USER_LOGIN,
  async ({ userId, ip, userAgent }) => {
    const user = await User.findById(userId);
    if (!user) return;

    await ActivityLogsService.logActivity({
      userId: String(user._id),
      userType: "user",
      title: "User Login",
      event: "LOGIN",
      ip,
      userAgent,
    });

    await UserPromotionsService.addPoint(user, "LOGIN");
  },
);

activityEvents.on(
  ActivityEvents.DRIVER_LOGIN,
  async ({ userId, ip, userAgent }) => {
    const driver = await Driver.findById(userId);
    if (!driver) return;

    await ActivityLogsService.logActivity({
      userId: String(driver._id),
      userType: "driver",
      title: "Driver Login",
      event: "LOGIN",
      ip,
      userAgent,
    });

    await DriverPromotionsService.addPoint(driver, "LOGIN");
  },
);

activityEvents.on(
  ActivityEvents.VENDOR_LOGIN,
  async ({
    user,
    ip,
    userAgent,
  }: {
    user: IVendor;
    ip?: string;
    userAgent?: string;
  }) => {
    const business = await businessService.getVendorBusiness(
      user._id.toString(),
    );

    if (!business) {
      activityLogEvents.emit(ActivityLogEventTypes.LOG_ACTIVITY, {
        userId: user._id.toString(),
        userType: "vendor",
        title: "Vendor Login",
        event: "LOGIN",
        description: "Vendor successfully logged in",
        ip,
        userAgent,
      });
      return;
    }

    // if(business.referredByCode) {
    //   activityEvents.emit(ActivityEvents.BUSINESS_SETUP, business!._id);
    // }

    // const business = await Business.findById(businessId);
    // if (!business) return;

    await ActivityLogsService.logActivity({
      userId: String(business._id),
      userType: "vendor",
      title: "Vendor Login",
      event: "LOGIN",
      ip,
      userAgent,
    });

    await BusinessPromotionsService.addPoint(business, "LOGIN");
  },
);

activityEvents.on(
  ActivityEvents.RIDER_RATING_GIVEN,
  async ({ riderId, rating, ip, userAgent }) => {
    const driver = await Driver.findById(riderId);
    if (!driver) return;

    await ActivityLogsService.logActivity({
      userId: String(driver._id),
      userType: "driver",
      title: "Rating Received",
      event: SystemEvents.RATING_GIVEN,
      metadata: { rating },
      ip,
      userAgent,
    });

    await DriverPromotionsService.addPoint(driver, SystemEvents.RATING_GIVEN, {
      value: rating,
    });
  },
);

activityEvents.on(
  ActivityEvents.OUTLET_RATING_GIVEN,
  async ({ outletId, rating, ip, userAgent }) => {
    const outlet = await Outlet.findById(outletId);
    if (!outlet) return;
    const business = await Business.findById(outlet.businessId);
    if (!business) return;

    await ActivityLogsService.logActivity({
      userId: String(business._id),
      userType: "vendor",
      title: "Rating Received",
      event: SystemEvents.RATING_GIVEN,
      metadata: { rating, outletId: String(outletId) },
      ip,
      userAgent,
    });

    await BusinessPromotionsService.addPoint(
      business,
      SystemEvents.RATING_GIVEN,
      {
        value: rating,
      },
    );
  },
);

activityEvents.on(
  AdminEvents.SETTINGS_UPDATED,
  async ({ adminId, changes, ip, userAgent }) => {
    const admin = await Admin.findById(adminId);
    if (!admin) return;

    await ActivityLogsService.logActivity({
      userId: String(admin._id),
      userType: "admin",
      title: `Admin ${admin.fullname} updated Settings`,
      event: AdminEvents.SETTINGS_UPDATED,
      description: `${admin.fullname} updated the main settings`,
      metadata: { changes },
      ip,
      userAgent,
    });
  },
);

activityEvents.on(
  AdminEvents.GENERAL_SETTINGS_UPDATED,
  async ({ adminId, changes, ip, userAgent }) => {
    const admin = await Admin.findById(adminId);
    if (!admin) return;

    await ActivityLogsService.logActivity({
      userId: String(admin._id),
      userType: "admin",
      title: `Admin ${admin.fullname} updated General Settings`,
      event: AdminEvents.GENERAL_SETTINGS_UPDATED,
      description: `${admin.fullname} updated the general settings`,
      metadata: { changes },
      ip,
      userAgent,
    });
  },
);

activityEvents.on(
  AdminEvents.PROMOTION_SETTINGS_UPDATED,
  async ({ adminId, changes, ip, userAgent }) => {
    const admin = await Admin.findById(adminId);
    if (!admin) return;

    await ActivityLogsService.logActivity({
      userId: String(admin._id),
      userType: "admin",
      title: `Admin ${admin.fullname} updated Promotion Settings`,
      event: AdminEvents.PROMOTION_SETTINGS_UPDATED,
      description: `${admin.fullname} updated the promotion settings`,
      metadata: { changes },
      ip,
      userAgent,
    });
  },
);

export default activityEvents;
