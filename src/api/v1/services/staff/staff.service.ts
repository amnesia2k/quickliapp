import { Roles } from "../../constants/roles.constant";
import emailEmitter, { EmailEvents } from "../../events/email/email.event";
import { IPermission } from "../../models/Permission.model";
import Role from "../../models/Roles.model";
import Staff, {
  IStaff,
  StaffRole,
  StaffStatus,
} from "../../models/Staff.model";
import Business from "../../models/Business.model";
import { CustomError, sanitizeForm } from "../../utils";
import { BaseServiceModel } from "../../utils/base";
import AuthService from "../auth/auth.service";
import OtpService from "../otp/otp.service";
import TermiService, { SmsMessages } from "../termii/termii.service";
import { buildSearchFilter } from "../../utils/search/search.filter.util";
import ENV from "../../constants/env.constant";
import { normalizeBaseUrl } from "../../utils/url";

class IStaffService extends BaseServiceModel<IStaff> {
  static Model = Staff;

  /**
   * Invite a staff to a business.
   * The staff will receive an invite (handled elsewhere, e.g., via email).
   * If staff with email/phone exists for business, throw error.
   */
  async inviteStaff({
    businessId,
    fullName,
    email,
    phone,
    role = "support",
    invitedBy,
    profilePicture,
    setupLink,
  }: {
    businessId: string;
    fullName: string;
    email: string;
    phone: string;
    role?: StaffRole;
    invitedBy?: string;
    profilePicture?: string;
    setupLink?: string;
  }) {
    // Check if staff with email or phone already exists for this business
    const existing = await Staff.findOne({
      businessId,
      $or: [{ email }, { phone: phone }],
    });
    if (existing) {
      throw new CustomError(
        "Staff with this email or phone already exists.",
        406,
      );
    }

    // Generate a random temporary password
    const tempPassword = Math.random().toString(36).slice(-8);

    const dashboardBaseUrl = normalizeBaseUrl(ENV.STAFF_DASHBOARD_URL);
    const loginLink = `${dashboardBaseUrl}/login`;

    const staff = await Staff.create({
      businessId,
      fullName,
      email,
      phone: phone,
      password: tempPassword,
      role,
      status: "invited",
      invitedBy,
      profilePicture,
    });

    const business = await Business.findById(businessId).select("name");

    if (email) {
      emailEmitter.emit(EmailEvents.SEND_DYNAMIC_EMAIL, {
        to: email,
        subject: `You've been Invited to Manage ${business?.name || "Quickli"} on Quickli App`,
        template: "vendor_staff_invite",
        context: {
          staffName: fullName?.split(" ")?.[0] || fullName,
          businessName: business?.name || "Quickli",
          loginLink,
          staffEmail: email,
          tempPassword,
        },
      });
    }

    return {
      message: "Staff invited successfully.",
      staff: staff.toJSON(),
      tempPassword, // For dev/testing; in prod, don't return this
    };
  }

  /**
   * Staff login with email/phone and password.
   */
  async login({
    username,
    password,
    method,
    // businessId,
  }: {
    username: string;
    password: string;
    method: "email" | "phone";
    // businessId: string;
  }) {
    if (!["email", "phone"].includes(method)) {
      throw new CustomError("Method not allowed!", 406);
    }

    const query: any = {
      [method]: username,
      //   businessId,
      status: { $in: ["active", "invited"] },
    };

    // Use Staff static login for password check and token generation
    const staff = await Staff.login({ ...query, password });

    return {
      message: "Staff logged in successfully.",
      staff,
    };
  }

  /**
   * Request password reset for staff (send OTP to email/phone).
   */
  async requestPasswordReset({
    email,
    phone,
    // businessId,
  }: {
    email?: string;
    phone?: string;
    // businessId: string;
  }) {
    const staff = await Staff.findOne({
      //   businessId,
      ...(email ? { email } : {}),
      ...(phone ? { phone } : {}),
    });

    if (!staff) {
      throw new CustomError("Staff not found.", 404);
    }

    // send otp
    // Generate OTP for password reset
    if (email) {
      const emailOtp = await OtpService.generate({
        email,
        role: "reset_staff_password",
        method: "email",
      });

      emailEmitter.emit(EmailEvents.SEND_DYNAMIC_EMAIL, {
        to: email,
        subject: "Reset Your Password",
        template: "resetpw_mail",
        context: {
          firstName: staff.fullName?.split(" ")?.[0] || staff.fullName,
          otp: emailOtp.code,
        },
      });
    }
    if (phone) {
      const phoneOtp = await OtpService.generate({
        phone: phone,
        role: "reset_staff_password",
        method: "phone",
        channel: "sms",
      });

      await OtpService.sendPhoneOtp({
        phone,
        code: phoneOtp.code,
        channel: "sms",
        template: "passwordReset",
        otp: phoneOtp,
      });
    }

    return {
      message: "OTP sent for password reset.",
    };
  }

  /**
   * Reset staff password using OTP.
   */
  async resetPassword({
    email,
    phone,
    code,
    newPassword,
  }: {
    email?: string;
    phone?: string;
    code: string;
    newPassword: string;
  }) {
    const staff = await Staff.findOne({
      ...(email ? { email } : {}),
      ...(phone ? { phone } : {}),
    });

    if (!staff) {
      throw new CustomError("Staff not found.", 404);
    }

    // Verify OTP
    let isValidOtp = false;
    if (email) {
      isValidOtp = await OtpService.verifyOtp(code, {
        email,
        role: "reset_staff_password",
      });
    } else if (phone) {
      isValidOtp = await OtpService.verifyOtp(code, {
        phone: phone,
        role: "reset_staff_password",
      });
    }

    if (!isValidOtp) {
      throw new CustomError("Invalid or expired OTP.", 400);
    }

    staff.password = newPassword;
    staff.status = "active";
    await staff.save();

    return {
      message: "Password reset successfully.",
    };
  }

  /**
   * Get all staff for a business.
   */
  async getStaffList(businessId: string, query: { search?: string } = {}) {
    const match: any = { businessId };
    const search = buildSearchFilter(query, ["fullName", "email", "phone"]);
    const filter = search ? { ...match, ...search } : match;

    const staffList = await Staff.find(filter);

    const withPermissions = await Promise.all(
      staffList.map(async (staff) => {
        const role = await Role.findOne({
          name: staff.role,
          entity: businessId,
        })
          .populate<{ permissions: IPermission[] }>("permissions")
          .lean();

        return {
          ...staff.toJSON(),
          permissions: role?.permissions?.map((p) => p.key)?.flat() || [],
        };
      }),
    );

    return withPermissions;
  }

  /**
   * Get a staff by id.
   */
  async getStaffById(staffId: string) {
    const staff = await Staff.findById(staffId);
    if (!staff) throw new CustomError("Staff not found.", 404);

    const role = await Role.findOne({
      name: staff.role,
      entity: staff.businessId,
    })
      .populate<{ permissions: IPermission[] }>("permissions")
      .lean();

    return {
      ...staff.toJSON(),
      permissions: role?.permissions?.map((p) => p.key)?.flat() || [],
    };
  }

  /**
   * Update staff details (only certain fields).
   */
  async updateStaff(
    staffId: string,
    data: Partial<
      Pick<IStaff, "fullName" | "role" | "status" | "profilePicture" | "phone">
    >,
  ) {
    const update = sanitizeForm(data);
    const staff = await Staff.findByIdAndUpdate(staffId, update, { new: true });
    if (!staff) {
      throw new CustomError("Staff not found.", 404);
    }
    return staff.toJSON();
  }

  /**
   * Update staff details (only certain fields).
   */
  async updateStaffRestricted(
    staffId: string,
    data: Partial<Pick<IStaff, "fullName" | "profilePicture" | "phone">>,
  ) {
    // Only allow fullName, profilePicture, and phone to be updated
    const allowedFields: (keyof IStaff)[] = [
      "fullName",
      "profilePicture",
      "fcmToken",
    ];
    const filteredData: Partial<IStaff> = {};
    for (const key of allowedFields) {
      if (data[key] !== undefined) {
        filteredData[key] = data[key];
      }
    }
    const update = sanitizeForm(filteredData);
    const staff = await Staff.findByIdAndUpdate(staffId, update, { new: true });
    if (!staff) {
      throw new CustomError("Staff not found.", 404);
    }
    return staff.toJSON();
  }

  /**
   * Update notification preferences for a staff member.
   */
  async updateNotificationPreferences(
    staffId: string,
    preferences: Record<string, any>,
  ) {
    const staff = await Staff.findById(staffId);
    if (!staff) {
      throw new CustomError("Staff not found.", 404);
    }

    const currentPreferences = staff.notificationPreferences;

    const keys = [
      "orderUpdates",
      "reviewAlerts",
      "payoutUpdates",
      "promotionsAndAnnouncement",
    ];
    const updatedPreferences = Object.fromEntries(
      keys.map((key) => [
        key,
        { ...(currentPreferences?.[key] || {}), ...(preferences?.[key] || {}) },
      ]),
    );

    const updatedStaff = await Staff.findByIdAndUpdate(
      staffId,
      { $set: { notificationPreferences: updatedPreferences } },
      { new: true },
    );

    return updatedStaff;
  }

  /**
   * Remove staff from business.
   */
  async removeStaff(staffId: string) {
    const staff = await Staff.findByIdAndDelete(staffId);
    if (!staff) {
      throw new CustomError("Staff not found.", 404);
    }
    return {
      message: "Staff removed successfully.",
    };
  }

  /**
   * Deactivate a staff member (set status to "inactive").
   * @param staffId
   * @returns updated staff object
   */
  async deactivateStaff(staffId: string) {
    const staff = await Staff.findByIdAndUpdate(
      staffId,
      { status: "inactive" },
      { new: true },
    );
    if (!staff) {
      throw new CustomError("Staff not found.", 404);
    }
    return staff.toJSON();
  }

  /**
   * Refresh authentication tokens for a staff member.
   * @param staffId
   * @returns refreshed staff object with new tokens
   */
  async refreshAuthToken(staffId: string) {
    const staff = await Staff.findById(staffId);
    if (!staff) {
      throw new CustomError("Staff not found.", 404);
    }
    return await AuthService.refreshAuthToken(staff, Roles.staff);
  }
}

const StaffService = new IStaffService();
export default StaffService;
