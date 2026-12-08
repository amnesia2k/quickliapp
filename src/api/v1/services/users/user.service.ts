import User, { IUser } from "@/api/v1/models/User.model";
import {
  CustomError,
  sanitizeForm,
  getFirstNameForEmail,
  formatPhoneNumber,
  getID,
  generateReferralCode,
} from "../../utils";
import OtpService from "../otp/otp.service";
import AuthService from "../auth/auth.service";
import oAuthService from "../oauth/oauth.service";
import { BaseServiceModel } from "../../utils/base";
import { Roles } from "../../constants/roles.constant";
import TermiService, { SmsMessages } from "../termii/termii.service";
import emailEmitter, { EmailEvents } from "../../events/email/email.event";
import { ObjectId } from "../../utils/types";
import WhatsappService from "../whatsapp/whatsapp.service";
import { Parser } from "json2csv";
import moment from "moment";
import ENV from "../../constants/env.constant";
import logger from "../../utils/logger/logger.util";
import UserPromotionsService from "../promotions/userpromotions";
import activityEvents, {
  ActivityEvents,
} from "../../events/activities/activities.events";
import {
  ActivityLogEventTypes,
  activityLogEvents,
} from "@/api/v1/events/activitylogs/activitylogs.events";

export class IUserService extends BaseServiceModel<IUser> {
  static Model = User;

  async signup(signupData: { phone: string; code: string }) {
    const existingUser = await User.findOne({
      phone: signupData.phone,
      phoneVerified: true,
    });

    if (existingUser) {
      throw new CustomError("Phone number is already registered.", 406);
    }

    const isValidOtp = await OtpService.verifyOtp(signupData.code, {
      phone: signupData.phone,
      role: "signup_user",
    });

    if (!isValidOtp) {
      throw new CustomError("Invalid verification code", 400);
    }

    const user = await User.create({
      phone: signupData.phone,
      phoneVerified: true,
      role: "customer",
    });

    const tokens = await AuthService.generateAuthToken(user, Roles.user);

    const userData = { ...user?.toJSON(), ...tokens };

    //send otp to user
    return {
      message: "User created successfully",
      user: userData,
    };
  }

  async login(loginData: {
    username: string;
    method: "email" | "phone";
    code: string;
    referredByCode?: string;
    ip?: string;
    userAgent?: string;
  }) {
    const { method, referredByCode, ip, userAgent } = loginData;
    let { username } = loginData;
    const allowedMethods = ["email", "phone"];
    if (!allowedMethods.includes(method)) {
      throw new CustomError("Method not allowed!", 406);
    }

    if (method === "phone") {
      username = formatPhoneNumber(username, false, true, "234");
    }

    const isValidOtp = await OtpService.verifyOtp(loginData.code, {
      [method]: username,
      role: "authenticate_user",
    });

    if (!isValidOtp) {
      throw new CustomError("Invalid verification code", 400);
    }

    if (referredByCode) {
      await UserPromotionsService.validateReferral(referredByCode);
    }

    const query: any = {
      [method]: username,
    };

    if (method === "email") {
      query.emailVerified = true;
    } else if (method === "phone") {
      query.phoneVerified = true;
    }

    let message = "User logged in successfully";
    let user = await User.findOne(query);

    if (!user) {
      const referralCode = generateReferralCode();
      user = await User.create({
        ...query,
        role: "customer",
        referralCode,
      });

      message = "User Signup Successfully";

      if (method === "email") {
        const firstName = getFirstNameForEmail(user?.fullname, username);

        if (user.emailVerified) {
          emailEmitter.emit(EmailEvents.SEND_DYNAMIC_EMAIL, {
            to: username,
            subject: "Welcome to Quickli. Your City, Delivered Faster",
            template: "welcome_user",
            context: {
              firstName,
            },
          });
        }
      }
    }

    // existing users
    if (user && !user?.referralCode) {
      const referralCode = generateReferralCode();
      user.referralCode = referralCode;
      await user.save();
    }

    if (message === "User Signup Successfully") {
      if (!user.referredByCode && referredByCode) {
        await UserPromotionsService.setupReferral(user, referredByCode);
      }
    }

    const tokens = await AuthService.generateAuthToken(user);
    const userData = { ...user?.toJSON(), ...tokens };

    if (message === "User Signup Successfully") {
      activityEvents.emit(ActivityEvents.SIGNUP, user._id);
    } else {
      activityEvents.emit(ActivityEvents.USER_LOGIN, {
        userId: user._id,
        ip,
        userAgent,
      });
    }

    activityLogEvents.emit(ActivityLogEventTypes.LOG_ACTIVITY, {
      userId: user._id.toString(),
      userType: "user",
      title: "User Login",
      event: "LOGIN",
      description: "User successfully logged in",
      ip,
      userAgent,
    });

    return {
      message,
      user: userData,
    };
  }

  //@NOtUsed
  async requestOtpForSignup(userData: { phone: string }) {
    const existingUser = await User.findOne({
      phone: userData.phone,
      phoneVerified: true,
    });

    if (existingUser) {
      throw new CustomError("Phone number is already registered.", 406);
    }

    // setup otp
    await OtpService.generate({
      phone: userData.phone,
      role: "signup_user",
      method: "phone",
      channel: "sms",
    });

    //send otp to user
    return {
      message: "Otp sent successfully, please verify your phone number.",
    };
  }

  async requestOtpForLogin(userData: {
    method: string;
    username: string;
    channel: "wa" | "sms";
  }) {
    const { method, channel } = userData;
    let { username } = userData;
    const allowedMethods = ["email", "phone"];
    if (!allowedMethods.includes(method)) {
      throw new CustomError("Method not allowed!", 404);
    }

    if (method === "phone") {
      username = formatPhoneNumber(username, false, true, "234");
    }

    const query: any = {
      [method]: username,
    };

    logger.info("query", {
      query,
      method,
      username,
      channel,
    });

    if (method === "email") {
      query.emailVerified = true;
    } else if (method === "phone") {
      query.phoneVerified = true;
    }

    const existingUser = await User.findOne(query);

    if (existingUser?.deactivated) {
      throw new CustomError(
        "Your account has been deactivated!, Contact Support for more detail",
        403,
      );
    }

    // setup otp
    const otp = await OtpService.generate({
      [method]: username,
      role: "authenticate_user",
      method: method as any,
      channel,
    });

    //send otp to user
    // method to send otp
    if (method === "email") {
      const emailSubject = !!existingUser
        ? "Verify your Login"
        : "Verify your Email";
      const firstName = getFirstNameForEmail(
        existingUser?.fullname,
        username,
        "there",
      );

      emailEmitter.emit(EmailEvents.SEND_DYNAMIC_EMAIL, {
        to: username,
        subject: emailSubject,
        template: "email_verification",
        context: {
          otp: otp.code,
          firstName,
        },
      });
    } else if (method === "phone" && channel === "sms") {
      await OtpService.sendPhoneOtp({
        phone: username,
        code: otp.code,
        channel: "sms",
        otp,
        template: !!existingUser ? "login" : "verification",
        userRole: "user",
      });
    } else if (method === "phone" && channel === "wa") {
      await WhatsappService.send(username, otp.code);
    }

    return {
      message: `Otp sent successfully, please verify your ${method}.`,
    };
  }

  async requestOtpForEmailUpdate({ email }: { email: string }) {
    const existingUser = await User.findOne({
      email,
      emailVerified: true,
    });

    if (existingUser) {
      throw new CustomError("Email is taken!", 406);
    }

    // setup otp
    const { code } = await OtpService.generate({
      email,
      role: "change_email",
      method: "email",
    });

    emailEmitter.emit(EmailEvents.SEND_DYNAMIC_EMAIL, {
      to: email,
      subject: "Verify your Email",
      template: "email_verification",
      context: {
        otp: code,
        firstName: email.split("@")[0],
      },
    });

    //send otp to user
    return {
      message: "Otp sent successfully, please verify your email.",
    };
  }

  async requestOtpForMobileUpdate({ phone }: { phone: string }) {
    phone = formatPhoneNumber(phone, false, true, "234");

    const existingUser = await User.findOne({
      phone,
      phoneVerified: true,
    });

    if (existingUser) {
      throw new CustomError("Phone is taken!", 406);
    }

    // setup otp
    const otp = await OtpService.generate({
      phone,
      role: "change_phone",
      method: "phone",
      channel: "sms",
    });

    await OtpService.sendPhoneOtp({
      phone,
      code: otp.code,
      channel: "sms",
      template: "verification",
      otp,
      userRole: "user",
    });

    //send otp to user
    return {
      message: "Otp sent successfully, please verify your phone number.",
    };
  }

  async googleLogin(idToken: string) {
    return await oAuthService.googleLogin(idToken);
  }

  async appleLogin(identityToken: string) {
    return await oAuthService.appleLogin(identityToken);
  }

  async linkSocialAccount(
    userId: string,
    provider: "google" | "apple",
    token: string,
  ) {
    return await oAuthService.linkSocialAccount(userId, provider, token);
  }

  // async verifyMobile(phone: string, code: string) {
  //   const user = await User.findOne({ phone, phoneVerified: false });

  //   if (!user) {
  //     throw new CustomError("User not found or phone already verified.", 404);
  //   }

  //   const isValidOtp = await OtpService.verifyOtp(code, {
  //     phone: user.phone,
  //     role: "signup_user",
  //   });

  //   if (!isValidOtp) {
  //     throw new CustomError("Invalid verification code.", 400);
  //   }

  //   user.phoneVerified = true;
  //   const tokens = await AuthService.generateAuthToken(user);

  //   // generate a new token for the user
  //   await user.save();

  //   const userData = { ...user?.toJSON(), ...tokens };
  //   return {
  //     message: "Phone number verified successfully.",
  //     user: userData,
  //   };
  // }

  // async verifyLogin(phone: string, code: string) {
  //   const user = await User.findOne({ phone, phoneVerified: true });

  //   if (!user) {
  //     throw new CustomError("User not found or phone already verified.", 404);
  //   }

  //   const isValidOtp = await OtpService.verifyOtp(code, {
  //     phone: user.phone,
  //     role: "signup_user",
  //   });

  //   if (!isValidOtp) {
  //     throw new CustomError("Invalid verification code.", 400);
  //   }

  //   user.phoneVerified = true;
  //   const tokens = await AuthService.generateAuthToken(user);

  //   // generate a new token for the user
  //   await user.save();

  //   const userData = { ...user?.toJSON(), ...tokens };
  //   return {
  //     message: "Phone number verified successfully.",
  //     user: userData,
  //   };
  // }

  //   // verification ...
  //   userSchema.methods.generateVerificationToken = async function () {
  //     const user = this;
  //     const token = jwt.sign(
  //       { _id: user._id, type: JwtTokenType.verification },
  //       process.env.JWT_SECRET as string,
  //       {
  //         expiresIn: 600, // expire time is very important for verifications
  //       }
  //     );

  //     return token;
  //   };

  //   userSchema.methods.generateToken = async function (type: JwtTokenType) {
  //     const user = this;
  //     const token = jwt.sign(
  //       { _id: user._id, type },
  //       process.env.JWT_SECRET as string,
  //       {
  //         expiresIn: 600, // expire time is very important for verifications
  //       }
  //     );

  //     return token;
  //   };

  //   //
  //   userSchema.methods.verify = async function () {
  //     const user = this;

  //     const name = `${user.firstName}`;
  //     const { code } = await Otp.generate(user);

  //     // return await EmailService.sendVerificationMail(user.email, { code, name });
  //   };

  /**
   * ======================
   * Activities
   * ======================
   */
  async getProfile(userId: string) {
    const user = await User.findById(userId);

    if (user && !user?.referralCode) {
      const referralCode = generateReferralCode();
      user.referralCode = referralCode;
      await user.save();
    }

    user!.earnings.balance = await UserPromotionsService.getEarnings(userId);

    return user?.toJSON();
  }

  async getUserById(userId: string | ObjectId) {
    const user = await User.findById(userId);

    if (!user) {
      throw new CustomError("User not found", 404);
    }

    return user;
  }

  async setupAccount(userId: string, data: Partial<IUser>) {
    const update = sanitizeForm(data);

    const user = await User.findByIdAndUpdate(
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

    if (!user.referredByCode && update.referredByCode) {
      await UserPromotionsService.setupReferral(user, update.referredByCode);
      activityEvents.emit(ActivityEvents.SIGNUP, user._id);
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

  async updateUser(userId: string, data: Partial<IUser>) {
    const update = data;

    // if (update.email) {
    //   await this.requestOtpForEmailUpdate({ email: update.email });
    // }

    const user = await User.findByIdAndUpdate(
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
    const existingUser = await User.findOne({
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

    const user = await User.findByIdAndUpdate(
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
    if (phone) {
      phone = formatPhoneNumber(phone, false, true, "234");
    }

    const existingUser = await User.findOne({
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

    const user = await User.findByIdAndUpdate(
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

  async refreshAuthToken(userId: string) {
    const user = await User.findById(userId);
    if (!user) {
      throw new CustomError("User not found", 404);
    }
    return await AuthService.refreshAuthToken(user);
  }

  async deactivateAccount(userId: string) {
    await User.findByIdAndUpdate(userId, {
      deactivated: true,
    });
  }

  async exportUsersAsCSV() {
    const users = await User.find({ role: "customer" }).lean();

    if (!users || users.length === 0) {
      return {
        csv: "",
        filename: "users.csv",
      };
    }

    const fields = [
      { label: "User Id", value: "_id" },
      { label: "Full Name", value: "fullname" },
      { label: "Email", value: "email" },
      { label: "Phone", value: "phone" },
      {
        label: "Wallet Balance",
        value: (row: any) => row.wallet?.balance ?? 0,
      },
      {
        label: "Wallet Currency",
        value: (row: any) => row.wallet?.currency ?? "NGN",
      },
      { label: "Email Verified", value: "emailVerified" },
      { label: "Phone Verified", value: "phoneVerified" },
      { label: "Deactivated", value: "deactivated" },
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
      const mapped = users.map((row: any) => {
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
        filename: `users_${ENV.NODE_ENV}_${moment().format("YYYYMMDD_HHmmss")}.csv`,
      };
    } catch (err) {
      throw new CustomError("Failed to export users as CSV", 500);
    }
  }
}

const UserService = new IUserService();
export default UserService;
