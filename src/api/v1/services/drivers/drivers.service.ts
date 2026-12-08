import { Roles } from "../../constants/roles.constant";
import emailEmitter, { EmailEvents } from "../../events/email/email.event";
import Driver, { IDriver } from "../../models/Driver.model";
import { ILocation } from "../../models/User.model";
import Vehicle from "../../models/Vehicle.model";
import {
  CustomError,
  sanitizeForm,
  getFirstNameForEmail,
  formatPhoneNumber,
  generateReferralCode,
} from "../../utils";
import moment from "moment";
import { Parser } from "json2csv";
import ENV from "../../constants/env.constant";
import { BaseServiceModel } from "../../utils/base";
import AuthService from "../auth/auth.service";
import OtpService from "../otp/otp.service";
import TermiService, { SmsMessages } from "../termii/termii.service";
import vehicleService from "./drivers.vehicles.service";
import bankAccountService from "../bankaccount/bankaccount.service";
import {
  CreateBankAccountDto,
  UpdateBankAccountDto,
} from "../bankaccount/bankaccount.service";
import DriverLocationService from "./drivers.location.service";
import logger from "../../utils/logger/logger.util";
import activityEvents, {
  ActivityEvents,
} from "../../events/activities/activities.events";
import {
  ActivityLogEventTypes,
  activityLogEvents,
} from "@/api/v1/events/activitylogs/activitylogs.events";
import DriverPromotionsService from "../promotions/userpromotions/driver";

interface SignupDriverDto {
  fullname: string;
  phone: string;
  email: string;
  password: string;
  driverType: "walker" | "rider";
  location?: ILocation;
  referredByCode?: string;
}

export class IDriverService extends BaseServiceModel<IDriver> {
  static Model = Driver;

  async signup({
    fullname,
    phone,
    email,
    password,
    driverType,
    location,
    referredByCode,
  }: SignupDriverDto) {
    if (phone) {
      phone = formatPhoneNumber(phone, false, true, "234");
      const existingPhoneUser = await Driver.findOne({
        phone,
        phoneVerified: true,
      });
      if (existingPhoneUser) {
        throw new CustomError("Phone number is already registered.", 406);
      }
    }

    if (email) {
      const existingEmailUser = await Driver.findOne({
        email,
        emailVerified: true,
      });
      if (existingEmailUser) {
        throw new CustomError("Email is already registered.", 406);
      }
    }

    if (referredByCode) {
      await DriverPromotionsService.validateReferral(referredByCode);
    }

    phone = formatPhoneNumber(phone, false, true, "234");
    const phoneOtp = await OtpService.generate({
      phone,
      role: "signup_driver",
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
      role: "signup_driver",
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

    const user = await Driver.findOneAndUpdate(
      { $or: [{ phone }, { email }] },
      {
        phone,
        email,
        fullname,
        password,
        driverType,
        location,
        role: Roles.driver,
      },
      {
        new: true,
        upsert: true,
        setDefaultsOnInsert: true,
      },
    );

    if (!user.referredByCode && referredByCode) {
      await DriverPromotionsService.setupReferral(user, referredByCode);
    }
    activityEvents.emit(ActivityEvents.DRIVER_SIGNUP, user._id);

    await user.populate("currentVehicle");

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

    const user = await Driver.login({ ...query });

    activityLogEvents.emit(ActivityLogEventTypes.LOG_ACTIVITY, {
      userId: user?._id?.toString(),
      userType: "driver",
      title: "Driver Login",
      event: "LOGIN",
      description: "Driver successfully logged in",
      ip,
      userAgent,
    });

    activityEvents.emit(ActivityEvents.DRIVER_LOGIN, {
      userId: user._id,
      ip,
      userAgent,
    });

    return {
      message: "User Logged In successfully",
      user,
    };
  }

  async verifyMobile(phone: string, code: string) {
    phone = formatPhoneNumber(phone, false, true, "234");
    const user = await Driver.findOne({ phone, phoneVerified: false });

    if (!user) {
      throw new CustomError("User not found or phone already verified.", 404);
    }

    const isValidOtp = await OtpService.verifyOtp(code, {
      phone: user.phone,
      role: "signup_driver",
    });

    if (!isValidOtp) {
      throw new CustomError("Invalid or expired verification code.", 400);
    }

    user.phoneVerified = true;
    await user.save();

    const tokens = await AuthService.generateAuthToken(user, Roles.driver);

    const userData = { ...user?.toJSON(), ...tokens };

    activityEvents.emit(ActivityEvents.DRIVER_SIGNUP, user._id);

    return {
      message: "Phone number verified successfully.",
      user: userData,
    };
  }

  async verifyEmail(email: string, code: string) {
    const user = await Driver.findOne({ email, emailVerified: false });

    if (!user) {
      throw new CustomError("User not found or phone already verified.", 404);
    }

    const isValidOtp = await OtpService.verifyOtp(code, {
      email: user.email,
      role: "signup_driver",
    });

    if (!isValidOtp) {
      throw new CustomError("Invalid or expired verification code.", 400);
    }

    user.emailVerified = true;
    await user.save();

    const firstName = getFirstNameForEmail(user.fullname, user.email);

    emailEmitter.emit(EmailEvents.SEND_DYNAMIC_EMAIL, {
      to: user.email,
      subject: "Welcome to Quickli App. Let's Ride & Earn",
      template: "welcome_rider",
      context: {
        riderName: firstName || user.fullname,
      },
    });

    const userData = { ...user?.toJSON() };

    activityEvents.emit(ActivityEvents.DRIVER_SIGNUP, user._id);

    return {
      message: "Email verified successfully.",
      user: userData,
    };
  }

  async requestResendOtpForEmail({ email }: { email: string }) {
    const existingUser = await Driver.findOne({
      email,
    });

    if (!existingUser) throw new CustomError("User not found!", 404);

    const emailOtp = await OtpService.generate({
      email,
      role: "signup_driver",
      method: "email",
    });

    emailEmitter.emit(EmailEvents.SEND_DYNAMIC_EMAIL, {
      to: email,
      subject: "Verify your Email",
      template: "email_verification",
      context: {
        otp: emailOtp.code,
        firstName: email.split("@")[0],
      },
    });

    return {
      message: "Otp sent successfully, please verify your email.",
    };
  }

  async requestResendOtpForMobile({ phone }: { phone: string }) {
    phone = formatPhoneNumber(phone, false, true, "234");
    const existingUser = await Driver.findOne({
      phone,
    });

    if (!existingUser) throw new CustomError("User not found!", 404);

    const phoneOtp = await OtpService.generate({
      phone,
      role: "signup_driver",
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

    return {
      message: "Otp sent successfully, please verify your phone number.",
    };
  }

  async requestOtpForEmailUpdate({ email }: { email: string }) {
    const existingUser = await Driver.findOne({
      email,
    });

    if (existingUser) {
      throw new CustomError("Email is taken!", 406);
    }

    const emailOtp = await OtpService.generate({
      email,
      role: "change_email",
      method: "email",
    });

    emailEmitter.emit(EmailEvents.SEND_DYNAMIC_EMAIL, {
      to: email,
      subject: "Verify your Email",
      template: "email_verification",
      context: {
        otp: emailOtp.code,
        firstName: email.split("@")[0],
      },
    });

    return {
      message: "Otp sent successfully, please verify your email.",
    };
  }

  async requestOtpForMobileUpdate({ phone }: { phone: string }) {
    const existingUser = await Driver.findOne({
      phone,
      phoneVerified: true,
    });

    if (existingUser) {
      throw new CustomError("Phone is taken!", 406);
    }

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

    return {
      message: "Otp sent successfully, please verify your phone number.",
    };
  }

  async getProfile(userId: string) {
    const user = await Driver.findById(userId).populate("currentVehicle");
    if (user && !user?.referralCode) {
      const referralCode = generateReferralCode();
      user.referralCode = referralCode;
      await user.save();
    }

    return user?.toJSON();
  }

  async getUserById(userId: string) {
    const user = await Driver.findById(userId);

    if (!user) {
      throw new CustomError("User not found", 404);
    }

    return user;
  }

  async setupAccount(userId: string, data: Partial<IDriver>) {
    // logger.info(data);

    const update = data;

    const user = await Driver.findByIdAndUpdate(
      userId,
      sanitizeForm({
        fullname: update.fullname,
        location: update.location,
        profilePicture: update.profilePicture,
        fcmToken: update.fcmToken,
        online: update.online,
      }),
      { new: true },
    );

    if (!user) {
      throw new CustomError("User not found", 404);
    }

    // location

    if (update.location) {
      try {
        await DriverLocationService.updateLocation(userId, update.location);
      } catch (e) {
        logger.error("Error updating Drivers Locaton!!!", e);
      }
    }

    // auth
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

  async changeEmailOrPhone(userId: string, data: Partial<IDriver>) {
    const update = data;

    const user = await Driver.findById(userId);

    if (!user) {
      throw new CustomError("User not found", 404);
    }

    if (update.phone && user.phoneVerified === true) {
      throw new CustomError(
        "Your Phone number has been verified Previously, Cannot Proceed with this request!",
        400,
      );
    }
    if (update.email && user.emailVerified === true) {
      throw new CustomError(
        "Your Email has been verified Previously, Cannot Proceed with this request!",
        400,
      );
    }

    await user.updateOne(
      sanitizeForm({
        email: update.email,
        phone: update.phone
          ? formatPhoneNumber(update.phone, false, true, "234")
          : "",
      }),
      { new: true },
    );

    let message = "";

    if (update.email) {
      await this.requestResendOtpForEmail({ email: update.email });
      message = "Verification Code Sent to your email";
    }

    if (update.phone) {
      await this.requestResendOtpForMobile({ phone: update.phone });
      message = "Verification Code Sent to your mobile";
    }

    return {
      message,
      user,
    };
  }

  async updateUser(userId: string, data: Partial<IDriver>) {
    // if (data?.location) logger.info(data.location);

    const update = sanitizeForm(data);

    const user = await Driver.findByIdAndUpdate(
      userId,
      sanitizeForm({
        fullname: update.fullname,
        location: update.location,
        profilePicture: update.profilePicture,
        notificationPreferences: update.notificationPreferences,
        fcmToken: update.fcmToken,
        online: update.online,
      }),
      { new: true },
    );

    if (update.location) {
      try {
        await DriverLocationService.updateLocation(userId, update.location);
      } catch (e) {
        logger.error("Error updating Drivers Locaton!!!", e);
      }
    }

    if (!user) {
      throw new CustomError("User not found", 404);
    }

    return user;
  }

  // async update

  async verifyUpdateEmail(userId: string, { email, code }) {
    const existingUser = await Driver.findOne({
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

    const user = await Driver.findByIdAndUpdate(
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
    const existingUser = await Driver.findOne({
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

    const user = await Driver.findByIdAndUpdate(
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
   * Refresh authentication tokens for a driver.
   * @param driverId
   * @returns refreshed driver object with new tokens
   */
  async refreshAuthToken(driverId: string) {
    const driver = await Driver.findById(driverId);
    if (!driver) {
      throw new CustomError("Driver not found.", 404);
    }
    return await AuthService.refreshAuthToken(driver, Roles.driver);
  }

  /**
   * Request password reset for driver (send OTP to email/phone).
   */
  async requestPasswordReset({
    email,
    phone,
  }: {
    email?: string;
    phone?: string;
  }) {
    if (phone) {
      phone = formatPhoneNumber(phone, false, true, "234");
    }

    const driver = await Driver.findOne({
      ...(email ? { email, emailVerified: true } : {}),
      ...(phone ? { phone, phoneVerified: true } : {}),
    });

    if (!driver) {
      throw new CustomError("Driver not found.", 404);
    }

    // send otp
    // Generate OTP for password reset
    if (email) {
      const emailOtp = await OtpService.generate({
        email,
        role: "reset_driver_password",
        method: "email",
      });

      emailEmitter.emit(EmailEvents.SEND_DYNAMIC_EMAIL, {
        to: email,
        subject: "Reset Your Password",
        template: "resetpw_mail",
        context: {
          firstName: getFirstNameForEmail(driver.fullname),
          otp: emailOtp.code,
        },
      });
    }
    if (phone) {
      const phoneOtp = await OtpService.generate({
        phone: phone,
        role: "reset_driver_password",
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
   * Reset driver password using OTP.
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

    const driver = await Driver.findOne({
      ...(email ? { email, emailVerified: true } : {}),
      ...(phone ? { phone, phoneVerified: true } : {}),
    });

    if (!driver) {
      throw new CustomError("Driver not found.", 404);
    }

    // Verify OTP
    let isValidOtp = false;
    if (email) {
      isValidOtp = await OtpService.verifyOtp(code, {
        email,
        role: "reset_driver_password",
      });
    } else if (phone) {
      isValidOtp = await OtpService.verifyOtp(code, {
        phone: phone,
        role: "reset_driver_password",
      });
    }

    if (!isValidOtp) {
      throw new CustomError("Invalid or expired OTP.", 400);
    }

    driver.password = newPassword;
    await driver.save();

    return {
      message: "Password reset successfully.",
    };
  }

  async deactivate(id: string) {
    const driver = await Driver.findByIdAndUpdate(
      id,
      { deactivated: true },
      { new: true },
    );
    return driver;
  }

  async exportDriversAsCSV() {
    // Fetch all drivers and populate currentVehicle
    const drivers = await Driver.find()
      .populate("currentVehicle")
      .lean({ virtuals: true });

    if (!drivers || drivers.length === 0) {
      return {
        csv: "",
        filename: "drivers.csv",
      };
    }

    const fields = [
      { label: "Driver Id", value: "_id" },
      { label: "Full Name", value: "fullname" },
      { label: "Email", value: "email" },
      { label: "Phone", value: "phone" },
      { label: "Driver Type", value: "driverType" },
      {
        label: "Vehicle Type",
        value: (row: any) => row.currentVehicle?.vehicleType ?? "",
      },
      {
        label: "Plate Number",
        value: (row: any) => row.currentVehicle?.plateNumber ?? "",
      },
      {
        label: "Vehicle Model",
        value: (row: any) => row.currentVehicle?.vehicleModel ?? "",
      },
      { label: "KYC Status", value: "kycStatus" },
      { label: "Is Fully Verified", value: "isFullyVerified" },
      { label: "Online", value: "online" },
      {
        label: "Wallet Balance",
        value: (row: any) => row.wallet?.balance ?? 0,
      },
      { label: "Country", value: "country" },
      {
        label: "Created At",
        value: (row: any) =>
          row.createdAt ? moment(row.createdAt).toISOString() : "",
      },
      {
        label: "Last Login",
        value: (row: any) =>
          row.lastLogin ? moment(row.lastLogin).toISOString() : "",
      },
    ];

    try {
      const parser = new Parser({ fields: fields.map((f) => f.label) });
      const mapped = drivers.map((row: any) => {
        const out: Record<string, any> = {};
        for (const field of fields) {
          let val =
            typeof field.value === "function"
              ? field.value(row)
              : (row as any)[field.value];
          if (val === null || typeof val === "undefined") val = "";
          out[field.label] = val;
        }
        return out;
      });
      const csv = parser.parse(mapped);
      return {
        csv,
        filename: `drivers_${ENV.NODE_ENV}_${moment().format("YYYYMMDD_HHmmss")}.csv`,
      };
    } catch (err) {
      throw new CustomError("Failed to export drivers as CSV", 500);
    }
  }

  /**
   * Onboard a vehicle for the driver. Creates or updates a primary vehicle for the driver.
   * If a primary vehicle of this type is found for this driver, it is updated, otherwise creates a new one (primary, enabled).
   * By default, new/updated vehicles are primary and enabled unless specified otherwise.
   * @param userId The id of the driver/user
   * @param data   Object with color, vehicleModel, plateNumber, vehicleType, vehiclePicture, license, enabled, primary (primary/enabled default true if not passed)
   * @returns      The created or updated Vehicle document (with all details)
   */
  async onboardVehicle(
    userId: string,
    data: {
      color: string;
      vehicleModel: string;
      plateNumber: string;
      vehicleType: "truck" | "car" | "tricycle" | "bicycle" | "motorcycle";
      vehiclePicture?: string;
      license?: string;
      licence?: string;
      nipostPermitUrl?: string;
    },
  ) {
    // Ensure driver exists
    const driver = await Driver.findById(userId);
    if (!driver) {
      throw new CustomError("Driver not found", 404);
    }

    // If nipostPermitUrl is present in data, update driver's nipostPermitUrl
    if (data.nipostPermitUrl) {
      driver.nipostPermitUrl = data.nipostPermitUrl;
      await driver.save();
    }

    // Default primary and enabled to true if not explicitly set
    const primary = true;
    const enabled = true;

    // Query for an existing primary vehicle of this type for this driver
    const existingVehicle = await Vehicle.findOne({
      driverId: userId,
      vehicleType: data.vehicleType,
      primary: true,
    });

    // Prepare the update/create payload
    const vehiclePayload = {
      driverId: userId,
      color: data.color,
      vehicleModel: data.vehicleModel,
      plateNumber: data.plateNumber,
      vehicleType: data.vehicleType,
      vehiclePicture: data.vehiclePicture,
      license: data?.licence || data.license,
      primary,
      enabled,
    };

    let resultVehicle;

    if (existingVehicle) {
      // Update only this one (keep as primary)
      // Only update allowed fields
      resultVehicle = await vehicleService.updateVehicle(
        existingVehicle._id.toString(),
        {
          color: vehiclePayload.color,
          vehicleModel: vehiclePayload.vehicleModel,
          plateNumber: vehiclePayload.plateNumber,
          vehicleType: vehiclePayload.vehicleType,
          vehiclePicture: vehiclePayload.vehiclePicture,
          license: vehiclePayload.license,
          primary: vehiclePayload.primary,
          enabled: vehiclePayload.enabled,
        },
      );
    } else {
      // No vehicle of this type created yet, create one and ensure it's primary
      resultVehicle = await vehicleService.createVehicle(vehiclePayload);
    }

    return {
      message: "Vehicle onboarded successfully",
      vehicle: { ...data, ...(resultVehicle?.toObject() || resultVehicle) },
    };
  }
}

const DriverService = new IDriverService();
export default DriverService;
