import { Roles } from "../../constants/roles.constant";
import activityEvents, {
  ActivityEvents,
} from "../../events/activities/activities.events";
import {
  ActivityLogEventTypes,
  activityLogEvents,
} from "@/api/v1/events/activitylogs/activitylogs.events";
import emailEmitter, { EmailEvents } from "../../events/email/email.event";
import Vendor, { IVendor } from "../../models/Vendor.model";
import {
  CustomError,
  sanitizeForm,
  getFirstNameForEmail,
  formatPhoneNumber,
} from "../../utils";
import { BaseServiceModel } from "../../utils/base";
import logger from "../../utils/logger/logger.util";
import AuthService from "../auth/auth.service";
import businessService from "../business/business.service";
import OtpService from "../otp/otp.service";
import BusinessPromotionsService from "../promotions/userpromotions/business";
import TermiService, { SmsMessages } from "../termii/termii.service";

class IVendorService extends BaseServiceModel<IVendor> {
  static Model = Vendor;

  async signup(signupData: {
    fullname: string;
    phone: string;
    email: string;
    password: string;
    referredByCode?: string;
  }) {
    const { fullname, phone, email, password, referredByCode } = signupData;
    if (phone) {
      const existingPhoneUser = await Vendor.findOne({
        phone,
        phoneVerified: true,
      });
      if (existingPhoneUser) {
        throw new CustomError("Phone number is already registered.", 406);
      }
    }

    if (email) {
      const existingEmailUser = await Vendor.findOne({
        email,
        emailVerified: true,
      });
      if (existingEmailUser) {
        throw new CustomError("Email is already registered.", 406);
      }
    }

    const vendorPayload: any = {
      phone,
      email,
      fullname,
      password,
      role: "owner",
    };

    if (referredByCode) {
      const isValid =
        await BusinessPromotionsService.validateReferral(referredByCode);
      if (isValid) {
        vendorPayload.referredByCode = referredByCode;
        vendorPayload.referredAt = new Date();
      }
    }

    const phoneOtp = await OtpService.generate({
      phone,
      role: "signup_vendor",
      method: "phone",
      channel: "sms",
    });

    await OtpService.sendPhoneOtp({
      phone,
      code: phoneOtp.code,
      channel: "sms",
      template: "verification",
      otp: phoneOtp,
    });

    const emailOtp = await OtpService.generate({
      email,
      role: "signup_vendor",
      method: "email",
    });

    const firstName = getFirstNameForEmail(fullname, email);

    emailEmitter.emit(EmailEvents.SEND_DYNAMIC_EMAIL, {
      to: email,
      subject: "Verify your Email",
      template: "email_verification",
      context: {
        otp: emailOtp.code,
        firstName,
      },
    });

    const user = await Vendor.findOneAndUpdate(
      { $or: [{ phone }, { email }] },
      vendorPayload,
      {
        new: true,
        upsert: true,
        setDefaultsOnInsert: true,
      },
    );

    // const tokens = await AuthService.generateAuthToken(user);
    const userData = { ...user?.toJSON() };

    return {
      message: "User created successfully",
      user: userData,
    };
  }

  async login({
    username,
    password,
    method,
    ip,
    userAgent,
  }: {
    username: string;
    method: string;
    password: string;
    ip?: string;
    userAgent?: string;
  }) {
    // const { method, username } = loginData;
    const allowedMethods = ["email", "phone"];
    if (!allowedMethods.includes(method)) {
      throw new CustomError("Method not allowed!", 406);
    }

    if (method === "phone") {
      username = formatPhoneNumber(username, false, true, "234");
    }

    const query = {
      [method]: username,
      [`${method}Verified`]: true,
      password,
    };

    const user = await Vendor.login({ ...query });

    activityEvents.emit(ActivityEvents.VENDOR_LOGIN, { user, ip, userAgent });

    return {
      message: "User Logged In successfully",
      user,
    };
  }

  async verifyMobile(phone: string, code: string) {
    phone = formatPhoneNumber(phone, false, true, "234");
    const user = await Vendor.findOne({ phone, phoneVerified: false });

    if (!user) {
      throw new CustomError("User not found or phone already verified.", 404);
    }

    const isValidOtp = await OtpService.verifyOtp(code, {
      phone: user.phone,
      role: "signup_vendor",
    });

    if (!isValidOtp) {
      throw new CustomError("Invalid or expired verification code.", 400);
    }

    user.phoneVerified = true;
    await user.save();

    // generate a new token for the user
    const tokens = await AuthService.generateAuthToken(user, Roles.vendor);

    const userData = { ...user?.toJSON(), ...tokens };
    return {
      message: "Phone number verified successfully.",
      user: userData,
    };
  }

  async verifyEmail(email: string, code: string) {
    const user = await Vendor.findOne({ email, emailVerified: false });

    if (!user) {
      throw new CustomError("User not found or phone already verified.", 404);
    }

    const isValidOtp = await OtpService.verifyOtp(code, {
      email: user.email,
      role: "signup_vendor",
    });

    if (!isValidOtp) {
      throw new CustomError("Invalid or expired verification code.", 400);
    }

    user.emailVerified = true;
    await user.save();

    const firstName = getFirstNameForEmail(user.fullname, user.email);

    emailEmitter.emit(EmailEvents.SEND_DYNAMIC_EMAIL, {
      to: user.email,
      subject: "Welcome to Quickli App. Let's Grow Your Business Together",
      template: "welcome_vendor",
      context: {
        vendorName: firstName || user.fullname,
      },
    });

    // generate a new token for the user
    // const tokens = await AuthService.generateAuthToken(user);

    const userData = { ...user?.toJSON() };
    return {
      message: "Email verified successfully.",
      user: userData,
    };
  }

  async requestResendOtpForEmail({ email }: { email: string }) {
    const existingUser = await Vendor.findOne({
      email,
      // emailVerified: true,
    });

    if (!existingUser) throw new CustomError("User not found!", 404);

    // if (existingUser) {
    //   throw new CustomError("Email is taken!", 406);
    // }

    // setup otp
    const emailOtp = await OtpService.generate({
      email,
      role: "signup_vendor",
      method: "email",
    });

    emailEmitter.emit(EmailEvents.SEND_DYNAMIC_EMAIL, {
      to: email,
      subject: "Verify your Email",
      template: "email_verification",
      context: {
        otp: emailOtp.code,
        firstName: existingUser?.fullname || email.split("@")?.[0],
      },
    });

    //send otp to user
    return {
      message: "Otp sent successfully, please verify your email.",
    };
  }

  async requestResendOtpForMobile({ phone }: { phone: string }) {
    logger.info("requestResendOtpForMobile@vendor", { phone });
    phone = formatPhoneNumber(phone, false, true, "234");
    const existingUser = await Vendor.findOne({
      phone,
      // phoneVerified: true,
    });

    if (!existingUser) throw new CustomError("User not found!", 404);

    // if (existingUser) {
    //   throw new CustomError("Phone is taken!", 406);
    // }

    // setup otp
    const phoneOtp = await OtpService.generate({
      phone,
      role: "signup_vendor",
      method: "phone",
      channel: "sms",
    });

    await OtpService.sendPhoneOtp({
      phone,
      code: phoneOtp.code,
      channel: "sms",
      template: "verification",
      otp: phoneOtp,
    });

    //send otp to user
    return {
      message: "Otp sent successfully, please verify your phone number.",
    };
  }

  async requestOtpForEmailUpdate({ email }: { email: string }) {
    const existingUser = await Vendor.findOne({
      email,
      // emailVerified: true,
    });

    if (existingUser) {
      throw new CustomError("Email is taken!", 406);
    }

    // setup otp
    const emailOtp = await OtpService.generate({
      email,
      role: "signup_vendor",
      method: "email",
    });

    emailEmitter.emit(EmailEvents.SEND_DYNAMIC_EMAIL, {
      to: email,
      subject: "Verify your Email",
      template: "email_verification",
      context: {
        otp: emailOtp.code,
        firstName: getFirstNameForEmail(existingUser?.fullname, email),
      },
    });

    //send otp to user
    return {
      message: "Otp sent successfully, please verify your email.",
    };
  }

  async requestOtpForMobileUpdate({ phone }: { phone: string }) {
    const existingUser = await Vendor.findOne({
      phone,
      phoneVerified: true,
    });

    if (existingUser) {
      throw new CustomError("Phone is taken!", 406);
    }

    // setup otp
    const phoneOtp = await OtpService.generate({
      phone,
      role: "change_phone",
      method: "phone",
      channel: "sms",
    });

    await OtpService.sendPhoneOtp({
      phone,
      code: phoneOtp.code,
      channel: "sms",
      template: "verification",
      otp: phoneOtp,
    });

    //send otp to user
    return {
      message: "Otp sent successfully, please verify your phone number.",
    };
  }

  /**
   * ======================
   * Activities
   * ======================
   */
  async getProfile(userId: string) {
    const user = await Vendor.findById(userId);
    return user;
  }

  async getUserById(userId: string) {
    const user = await Vendor.findById(userId);

    if (!user) {
      throw new CustomError("User not found", 404);
    }

    return user;
  }

  async setupAccount(userId: string, data: Partial<IVendor>) {
    const update = sanitizeForm(data);

    const user = await Vendor.findByIdAndUpdate(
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

    let message = "";

    if (update.email) {
      await this.requestOtpForEmailUpdate({ email: update.email });
      message = "Verification Code Sent to your email";
    }

    if (update.phone) {
      await this.requestOtpForMobileUpdate({ phone: update.phone });
      message = "Verification Code Sent to your mobile";
    }

    return {
      message,
      user,
    };
  }

  async updateUser(userId: string, data: Partial<IVendor>) {
    const update = data;

    const user = await Vendor.findByIdAndUpdate(
      userId,
      sanitizeForm({
        fullname: update.fullname,
        location: update.location,
        profilePicture: update.profilePicture,
        fcmToken: update.fcmToken,
      }),
      { new: true },
    );

    if (!user) {
      throw new CustomError("User not found", 404);
    }

    return user;
  }

  async verifyUpdateEmail(userId: string, { email, code }) {
    const existingUser = await Vendor.findOne({
      email,
      emailVerified: true,
    });

    if (existingUser) {
      throw new CustomError("Email is taken!", 406);
    }

    const isValidOtp = await OtpService.verifyOtp(code, {
      email,
      role: "change_email",
    });

    if (!isValidOtp) {
      throw new CustomError("Invalid verification code", 400);
    }

    const user = await Vendor.findByIdAndUpdate(
      userId,
      {
        email,
        emailVerified: true,
      },
      {
        new: true,
      },
    );

    return {
      message: "User updated successfully",
      user,
    };
  }

  async verifyUpdatePhone(userId: string, { phone, code }) {
    const existingUser = await Vendor.findOne({
      phone,
      phoneVerified: true,
    });

    if (existingUser) {
      throw new CustomError("Phone is taken!", 406);
    }

    const isValidOtp = await OtpService.verifyOtp(code, {
      phone,
      role: "change_phone",
    });

    if (!isValidOtp) {
      throw new CustomError("Invalid verification code", 400);
    }

    const user = await Vendor.findByIdAndUpdate(
      userId,
      {
        phone,
        phoneVerified: true,
      },
      {
        new: true,
      },
    );

    return {
      message: "User updated successfully",
      user,
    };
  }

  /**
   * Refresh authentication tokens for a vendor.
   * @param vendorId
   * @returns refreshed vendor object with new tokens
   */
  async refreshAuthToken(vendorId: string) {
    const vendor = await Vendor.findById(vendorId);
    if (!vendor) {
      throw new CustomError("Vendor not found.", 404);
    }
    return await AuthService.refreshAuthToken(vendor, Roles.vendor);
  }

  /**
   * Request password reset for vendor (send OTP to email/phone).
   */
  async requestPasswordReset({
    email,
    phone,
  }: {
    email?: string;
    phone?: string;
    // businessId: string;
  }) {
    if (phone) {
      phone = formatPhoneNumber(phone, false, true, "234");
    }

    const vendor = await Vendor.findOne({
      ...(email ? { email, emailVerified: true } : {}),
      ...(phone ? { phone, phoneVerified: true } : {}),
    });

    if (!vendor) {
      throw new CustomError("Vendor not found.", 404);
    }

    // send otp
    // Generate OTP for password reset
    if (email) {
      const emailOtp = await OtpService.generate({
        email,
        role: "reset_vendor_password",
        method: "email",
      });

      emailEmitter.emit(EmailEvents.SEND_DYNAMIC_EMAIL, {
        to: email,
        subject: "Reset Your Password",
        template: "resetpw_mail",
        context: {
          firstName: getFirstNameForEmail(vendor.fullname),
          otp: emailOtp.code,
        },
      });
    }
    if (phone) {
      const phoneOtp = await OtpService.generate({
        phone: phone,
        role: "reset_vendor_password",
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
   * Reset vendor password using OTP.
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
    if (phone) {
      phone = formatPhoneNumber(phone, false, true, "234");
    }
    const vendor = await Vendor.findOne({
      ...(email ? { email, emailVerified: true } : {}),
      ...(phone ? { phone, phoneVerified: true } : {}),
    });

    if (!vendor) {
      throw new CustomError("Vendor not found.", 404);
    }

    // Verify OTP
    let isValidOtp = false;
    if (email) {
      isValidOtp = await OtpService.verifyOtp(code, {
        email,
        role: "reset_vendor_password",
      });
    } else if (phone) {
      isValidOtp = await OtpService.verifyOtp(code, {
        phone: phone,
        role: "reset_vendor_password",
      });
    }

    if (!isValidOtp) {
      throw new CustomError("Invalid or expired OTP.", 400);
    }

    vendor.password = newPassword;
    vendor.status = "active";
    await vendor.save();

    return {
      message: "Password reset successfully.",
    };
  }

  async deactivateVendor(vendorId: string) {
    await Vendor.findByIdAndUpdate(vendorId, {
      deactivated: true,
    });
  }
}

const VendorService = new IVendorService();
export default VendorService;
