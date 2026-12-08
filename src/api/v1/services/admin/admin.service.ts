import Admin, { IAdmin } from "../../models/Admin.model";
import { AggregatePaginateResult } from "mongoose";
import { BaseServiceModel } from "../../utils/base";
import { CustomError, sanitizeForm, getFirstNameForEmail } from "../../utils";
import AuthService from "../auth/auth.service";
import { Roles } from "../../constants/roles.constant";
import ENV from "../../constants/env.constant";
import emailEmitter, { EmailEvents } from "../../events/email/email.event";
import OtpService from "../otp/otp.service";
import AdminPermissionService from "./permissions/admin.permissions.service";
import { buildSearchFilter } from "../../utils/search/search.filter.util";

export class AdminServiceImpl extends BaseServiceModel<IAdmin> {
  static Model = Admin;

  /**
   * Helper: attach admin role permissions to an admin response object.
   */
  private async attachPermissions(admin: any) {
    if (!admin) return admin;

    const adminObj = admin.toJSON ? admin.toJSON() : admin;

    const roleName = adminObj.role;
    const effectiveRoleName = roleName; // roleName === "admin" ? "super-admin" : roleName;

    const role =
      await AdminPermissionService.getAdminRoleByName(effectiveRoleName);

    const permissions =
      role?.permissions?.flatMap((p: any) =>
        Array.isArray(p.key) ? p.key : [p.key],
      ) || [];

    return { ...adminObj, permissions };
  }

  async coldInviteAdmin({
    fullname,
    email,
    role,
    secret,
  }: {
    fullname: string;
    email: string;
    role:
      | "admin"
      | "super-admin"
      | "support:manager"
      | "product:manager"
      | "finance:manager"
      | "operations:manager";
    secret: string;
  }) {
    if (secret !== ENV.ADMIN_SECRET) {
      throw new CustomError("You are not allowed to do that", 401);
    }

    const existing = await Admin.findOne({ email });
    if (existing) throw new CustomError("Admin already exists", 409);

    const tempPassword = Math.random().toString(36).slice(-8);

    const adminDoc = await Admin.create({
      fullname,
      email,
      password: tempPassword,
      role,
    });

    const admin = await this.attachPermissions(
      adminDoc.toJSON ? adminDoc.toJSON() : adminDoc,
    );

    emailEmitter.emit(EmailEvents.SEND_DYNAMIC_EMAIL, {
      to: email,
      subject: "You’ve been invited to join Quickli Admin Portal",
      template: "admin_invite",
      context: {
        fullname,
        email,
        password: tempPassword,
        role,
      },
    });

    return { message: "Admin invited successfully", admin };
  }

  async inviteAdmin(data: {
    fullname: string;
    email: string;
    role:
      | "admin"
      | "super-admin"
      | "support:manager"
      | "product:manager"
      | "finance:manager"
      | "operations:manager";
  }) {
    return this.coldInviteAdmin({ ...data, secret: ENV.ADMIN_SECRET! });
  }

  async login(email: string, password: string) {
    const admin = await Admin.login({ email, password });
    if (admin.deactivated) {
      throw new CustomError(
        "Your account has been deactivated. Please contact support.",
        401,
      );
    }
    const adminWithPermissions = await this.attachPermissions(admin);
    return { message: "Login successful", admin: adminWithPermissions };
  }

  async requestPasswordReset(email: string) {
    const admin = await Admin.findOne({ email });
    if (!admin) throw new CustomError("Admin not found", 404);

    const emailOtp = await OtpService.generate({
      email,
      role: "reset_admin_password",
      method: "email",
    });

    emailEmitter.emit(EmailEvents.SEND_DYNAMIC_EMAIL, {
      to: email,
      subject: "Quickli Admin Password Reset",
      template: "resetpw_mail",
      context: {
        firstName: getFirstNameForEmail(admin.fullname),
        otp: emailOtp.code,
      },
    });

    return { message: "Temporary password sent to your email." };
  }

  /**
   * Reset admin password using OTP.
   */
  async resetPassword({
    email,
    code,
    newPassword,
  }: {
    email?: string;
    code: string;
    newPassword: string;
  }) {
    const user = await Admin.findOne({
      email,
    });

    if (!user) {
      throw new CustomError("Admin not found.", 404);
    }

    // Verify OTP
    const isValidOtp = await OtpService.verifyOtp(code, {
      email,
      role: "reset_admin_password",
    });

    if (!isValidOtp) {
      throw new CustomError("Invalid or expired OTP.", 400);
    }

    user.password = newPassword;
    if (user.status !== "suspended") user.status = "active";
    await user.save();

    return {
      message: "Password Reset Succesfully",
    };
  }

  async refreshAuthToken(adminId: string) {
    const admin = await Admin.findById(adminId);
    if (!admin) throw new CustomError("Admin not found", 404);

    return await AuthService.refreshAuthToken(admin, Roles.admin);
  }

  /**
   * ======================
   * Activities
   * ======================
   */
  async getProfile(userId: string) {
    const user = await Admin.findById(userId);
    if (!user) return user;
    return this.attachPermissions(user.toJSON ? user.toJSON() : user);
  }

  async getUserById(userId: string) {
    const user = await Admin.findById(userId);

    if (!user) {
      throw new CustomError("User not found", 404);
    }

    return this.attachPermissions(user.toJSON ? user.toJSON() : user);
  }

  async setupAccount(userId: string, data: Partial<IAdmin>) {
    const update = sanitizeForm(data);

    const user = await Admin.findByIdAndUpdate(
      userId,
      {
        fullname: update.fullname,
        location: update.location,
        profilePicture: update.profilePicture,
      },
      { new: true },
    );

    if (!user) {
      throw new CustomError("User not found", 404);
    }

    // let message = "";

    // if (update.email) {
    //   await this.requestOtpForEmailUpdate({ email: update.email });
    //   message = "Verification Code Sent to your email";
    // }

    return {
      //   message,
      user,
    };
  }

  async updateSelf(
    adminId: string,
    data: { fullname?: string; profilePicture?: string },
  ) {
    const update = sanitizeForm({
      fullname: data.fullname,
      profilePicture: data.profilePicture,
    });

    if (Object.keys(update).length === 0) {
      return this.getUserById(adminId);
    }

    const admin = await Admin.findByIdAndUpdate(
      adminId,
      { $set: update },
      { new: true },
    );

    if (!admin) {
      throw new CustomError("Admin not found", 404);
    }

    return await this.attachPermissions(admin.toJSON());
  }

  async updateAdmin(adminId: string, data: Partial<IAdmin>) {
    const update = sanitizeForm({
      fullname: data.fullname,
      profilePicture: data.profilePicture,
      role: data.role,
      email: data.email,
    });

    if (Object.keys(update).length === 0) {
      return this.getUserById(adminId);
    }

    const admin = await Admin.findByIdAndUpdate(
      adminId,
      { $set: update },
      { new: true },
    );

    if (!admin) {
      throw new CustomError("Admin not found", 404);
    }

    return await this.attachPermissions(admin.toJSON());
  }

  async listAllAdmins(
    params: {
      page?: number;
      limit?: number;
      search?: string;
      role?: string;
      status?: string;
    } = {},
  ): Promise<AggregatePaginateResult<any>> {
    const { page = 1, limit = 10, search, role, status } = params;

    const match: any = {};

    if (role) match.role = role;
    if (status) match.status = status;

    const searchFilter = buildSearchFilter({ search }, ["fullname", "email"]);

    const pipeline: any[] = [{ $match: match }];

    if (searchFilter) {
      pipeline.push({ $match: searchFilter });
    }

    pipeline.push(
      { $sort: { createdAt: -1 } },
      {
        $project: {
          password: 0,
          tokens: 0,
          __v: 0,
        },
      },
    );

    const aggregation = Admin.aggregate(pipeline);

    const paginatedResult = await Admin.aggregatePaginate(aggregation, {
      page,
      limit,
    });

    return paginatedResult;
  }

  async deactivateAdmin(adminId: string) {
    const admin = await Admin.findById(adminId);
    if (!admin) throw new CustomError("Admin not found", 404);

    if (admin.deactivated) {
      throw new CustomError("Admin account is already deactivated", 400);
    }

    admin.deactivated = true;
    await admin.save();

    return await this.attachPermissions(admin.toJSON());
  }

  async reactivateAdmin(adminId: string) {
    const admin = await Admin.findById(adminId);
    if (!admin) throw new CustomError("Admin not found", 404);

    if (!admin.deactivated) {
      throw new CustomError("Admin account is not deactivated", 400);
    }

    admin.deactivated = false;
    await admin.save();

    return await this.attachPermissions(admin.toJSON());
  }
}

const AdminService = new AdminServiceImpl();
export default AdminService;
