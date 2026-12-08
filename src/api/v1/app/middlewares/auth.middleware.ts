import ENV from "@/api/v1/constants/env.constant";
import jwt from "jsonwebtoken";
import respond from "@/api/v1/utils/respond";
import { CustomError, jsonify } from "@/api/v1/utils";
import { NextFunction, Request, Response } from "express";
import UserService from "../../services/users/user.service";
import VendorService from "../../services/vendors/vendors.service";
import { BaseServiceModel } from "../../utils/base";
import StaffService from "../../services/staff/staff.service";
import User, { IUser } from "../../models/User.model";
import { IVendor } from "../../models/Vendor.model";
import { IStaff } from "../../models/Staff.model";
import AdminService from "../../services/admin/admin.service";
import DriverService from "../../services/drivers/drivers.service";
import { IBusiness } from "../../models/Business.model";
import { IOutlet } from "../../models/Outlet.model";
import { Server } from "socket.io";
import logger from "../../utils/logger/logger.util";

declare module "express-serve-static-core" {
  interface Request {
    // user: IUser | IVendor | IStaff;
    user: any;
    token: any;
    decodedToken?: any;
    business: IBusiness;
    outlet: IOutlet;
    io: Server;
  }
}

export const verifyAuthToken = async (
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<any> => {
  try {
    // const token = req.get("Authorization")?.split("Bearer ")[1];
    const token = req.headers["authorization"]?.replace("Bearer ", "");

    // check if it exists
    if (!token) return respond(res, 401, "Please Authenticate");

    // check if it's valid

    const secret = ENV.ACCESS_TOKEN_SEC;
    let decoded: any;
    try {
      decoded = jwt.verify(token, secret);
    } catch (err) {
      respond(res, 401, "Invalid or Expired Token");
      return;
    }

    // check if user exists
    // const user = await UserService.getUserById(decoded._id);
    const user = await User.findOne({
      _id: decoded._id,
      "tokens.accessToken": token,
    });
    if (!user) return respond(res, 401, "Please Authenticate");

    // if (!user.isAccountVerified)
    //   return respond(res, 403, "pls verify your account");

    if (user.deactivated)
      return respond(
        res,
        403,
        "Your account has been deactivated!, Contact Support for more detail",
      );

    req.user = user;
    req.token = token;

    return next();
  } catch (e) {
    // if something went wrong
    respond(res, 401, "Pls Authenticate");
  }
};

export const attachUserIfAuthenticated = async (
  req: Request,
  _res: Response,
  next: NextFunction,
): Promise<any> => {
  try {
    const token = req.headers["authorization"]?.replace("Bearer ", "");
    if (!token) return next();

    let decoded: any;
    try {
      decoded = jwt.verify(token, ENV.ACCESS_TOKEN_SEC);
    } catch (err) {
      return next();
    }

    const user = await User.findOne({
      _id: decoded._id,
      "tokens.accessToken": token,
    });

    if (!user) return next();

    req.user = user;
    req.token = token;

    return next();
  } catch (e) {
    return next();
  }
};

export const verifyVendorAuthToken = async (
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<any> => {
  try {
    // const token = req.get("Authorization")?.split("Bearer ")[1];
    const token = req.headers["authorization"]?.replace("Bearer ", "");

    // check if it exists
    if (!token) return respond(res, 401, "Please Authenticate");

    // check if it's valid

    const secret = ENV.ACCESS_TOKEN_SEC;
    let decoded: any;
    try {
      decoded = jwt.verify(token, secret);
    } catch (err) {
      respond(res, 401, "Invalid or Expired Token");
      return;
    }

    // check if user exists
    const user = await VendorService.model.findOne({
      _id: decoded._id,
      "tokens.accessToken": token,
    });
    if (!user) return respond(res, 401, "Please Authenticate");

    // if (!user.isAccountVerified)
    //   return respond(res, 403, "pls verify your account");

    if (user.deactivated)
      return respond(
        res,
        403,
        "Your account has been deactivated!, Contact Support for more detail",
      );

    req.user = user;
    req.token = token;

    return next();
  } catch (e) {
    // if something went wrong
    respond(res, 401, "Pls Authenticate");
  }
};

export const verifyStaffAuthToken = async (
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<any> => {
  try {
    // const token = req.get("Authorization")?.split("Bearer ")[1];
    const token = req.headers["authorization"]?.replace("Bearer ", "");

    // check if it exists
    if (!token) return respond(res, 401, "Please Authenticate");

    // check if it's valid

    const secret = ENV.ACCESS_TOKEN_SEC;
    let decoded: any;
    try {
      decoded = jwt.verify(token, secret);
    } catch (err) {
      respond(res, 401, "Invalid or Expired Token");
      return;
    }

    // check if user exists
    const user = await StaffService.model.findOne({
      _id: decoded._id,
      "tokens.accessToken": token,
    });
    if (!user) return respond(res, 401, "Please Authenticate");

    // if (!user.isAccountVerified)
    //   return respond(res, 403, "pls verify your account");

    const activeStatuses = ["active", "invited"];
    if (!activeStatuses.includes(user.status))
      return respond(
        res,
        403,
        "Your account has been deactivated!, Contact Support for more detail",
      );

    req.user = user;
    req.token = token;

    return next();
  } catch (e) {
    // if something went wrong
    respond(res, 401, "Pls Authenticate");
  }
};

export const verifyRefreshAuthStateByTokenQuery =
  (Model: BaseServiceModel<any>) =>
  async (req: any, res: Response, next: NextFunction): Promise<any> => {
    try {
      const { token } = req.query;
      if (!token)
        return respond(res, 403, "Your token is either invalid or expired");

      const decoded: any = jwt.verify(token, ENV.REFRESH_TOKEN_SEC);
      if (!decoded)
        return respond(res, 403, "Your token is either invalid or expired");

      const user = await Model.model.findOne({
        _id: decoded._id,
        "tokens.refreshToken": token,
      });

      if (!user) return respond(res, 404, "Sorry but this user is not found!");

      req.user = user;
      req.decodedToken = decoded;

      next();
    } catch (e: any) {
      console.log(e);
      respond(res, 403, "Your token is either invalid or expired");
    }
  };

export const verifyAuthTokenAll = async (
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<any> => {
  try {
    // const token = req.get("Authorization")?.split("Bearer ")[1];
    const token = req.headers["authorization"]?.replace("Bearer ", "");

    // check if it exists
    if (!token) return respond(res, 401, "Please Authenticate");

    // check if it's valid

    const secret = ENV.ACCESS_TOKEN_SEC;
    let decoded: any;
    try {
      decoded = jwt.verify(token, secret);
    } catch (err) {
      respond(res, 401, "Invalid or Expired Token");
      return;
    }

    //taking note, there is no rider in the verifyAll
    let user;
    if (decoded.role === "user") {
      user = await User.findOne({
        _id: decoded._id,
        "tokens.accessToken": token,
      });
    } else if (decoded.role === "vendor") {
      user = await VendorService.model.findOne({
        _id: decoded._id,
        "tokens.accessToken": token,
      });
    } else if (decoded.role === "staff") {
      user = await StaffService.model.findOne({
        _id: decoded._id,
        "tokens.accessToken": token,
      });
    } else if (decoded.role === "driver") {
      user = await DriverService.model.findOne({
        _id: decoded._id,
        "tokens.accessToken": token,
      });
    } else {
      user = null;
    }
    if (!user) return respond(res, 401, "Please Authenticate");

    // if (!user.isAccountVerified)
    //   return respond(res, 403, "pls verify your account");

    if (user.deactivated)
      return respond(
        res,
        403,
        "Your account has been deactivated!, Contact Support for more detail",
      );

    req.user = user;
    req.token = token;

    return next();
  } catch (e) {
    // if something went wrong
    respond(res, 401, "Pls Authenticate");
  }
};

export const verifyDriverAuthToken = async (
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<any> => {
  try {
    const token = req.headers["authorization"]?.replace("Bearer ", "");
    // check if it exists
    if (!token) return respond(res, 401, "Please Authenticate");

    // check if it's valid
    const secret = ENV.ACCESS_TOKEN_SEC;
    let decoded: any;
    try {
      decoded = jwt.verify(token, secret);
    } catch (err) {
      respond(res, 401, "Invalid or Expired Token");
      return;
    }

    // check if user exists
    const user = await DriverService.model.findOne({
      _id: decoded._id,
      "tokens.accessToken": token,
    });
    if (!user) return respond(res, 401, "Please Authenticate");

    if (user.deactivated)
      return respond(
        res,
        403,
        "Your account has been deactivated!, Contact Support for more detail",
      );

    req.user = user;
    req.token = token;

    return next();
  } catch (e) {
    respond(res, 401, "Pls Authenticate");
  }
};

export const verifyAdminAuthToken = async (
  req: any,
  res: Response,
  next: NextFunction,
): Promise<any> => {
  try {
    const token = req.headers["authorization"]?.replace("Bearer ", "");
    // check if it exists
    if (!token) return respond(res, 401, "Pls Authenticate");

    // check if it's valid
    const decoded: any = jwt.verify(token, ENV.ACCESS_TOKEN_SEC);
    if (!decoded) return respond(res, 401, "Pls Authenticate");

    // check if user exists
    const user = await AdminService.getByIdAndToken(decoded._id, token);
    if (!user) return respond(res, 401, "Pls Authenticate");

    if (user.status === "suspended")
      return respond(
        res,
        403,
        "Your account has been deactivated!, Contact Support for more detail",
      );

    // verificaton
    // if (!user.isAccountVerified)
    //   return respond(res, 403, "pls verify your account");

    req.user = user;
    req.token = token;

    next();
  } catch (e) {
    // if something went wrong
    respond(res, 401, "Pls Authenticate");
  }
};

export const rbac = (...roles: string[]) => {
  return (req: Request, res: Response, next: NextFunction) => {
    try {
      if (!req.user) throw new CustomError("Unauthorized", 401);

      const hasPermission = roles.includes(req.user.role);
      if (!hasPermission) {
        throw new CustomError(
          "You are not allowed to perform this action",
          403,
        );
      }

      next();
    } catch (error: any) {
      return respond(res, error.statusCode || 403, error.message);
    }
  };
};

// export const obsucredDriverDataMiddleWare = (
//   req: any,
//   res: Response,
//   next: NextFunction
// ) => {
//   req.user = jsonify(req.user, function () {
//     return DriverService.obscureUserStrict(this);
//   });

//   next()
// };

// export const verifyAdminToken = async (
//   req: any,
//   res: Response,
//   next: NextFunction
// ) => {
//   verifyAuthToken(req, res, () => {
//     if (!req.user.isAdmin)
//       return respond(res, 403, "You not allowed to do that!");
//     next();
//   });
// };

// export const verifyAuthStateByCodeQueryUser = async (
//   req: any,
//   res: Response,
//   next: () => any,
// ) => {
//   try {
//     const { code } = req.query;
//     if (!code)
//       return respond(res, 403, "Your code is either invalid or expired");

//     const dCode = await Otp.getById(code);
//     const decoded: any = jwt.verify(
//       dCode!.token,
//       ENV.NODE_ENV === "production"
//         ? ENV.REFRESH_TOKEN_SEC
//         : ENV.DEV_REFRESH_TOKEN_SEC,
//     );
//     if (!decoded)
//       return respond(res, 403, "Your token is either invalid or expired");

//     const user = await UserService.getUserById(decoded.id);
//     if (!user) return respond(res, 404, "Sorry but this user is not found!");

//     req.user = user;
//     req.decodedToken = decoded;

//     return next();
//   } catch (e: any) {
//     respond(res, 403, "Your token is either invalid or expired");
//   }
// };

// export const verifyAuthStateByCodeQueryDriver = async (
//   req: any,
//   res: Response,
//   next: NextFunction,
// ): Promise<any> => {
//   try {
//     const { code } = req.query;
//     if (!code)
//       return respond(res, 403, "Your code is either invalid or expired");

//     const dCode = await Otp.getById(code);
//     const decoded: any = jwt.verify(
//       dCode!.token,
//       ENV.NODE_ENV === "production"
//         ? ENV.REFRESH_TOKEN_SEC
//         : ENV.DEV_REFRESH_TOKEN_SEC,
//     );
//     if (!decoded)
//       return respond(res, 403, "Your token is either invalid or expired");

//     const user = await DriverService.getDriverById(decoded.id);
//     if (!user) return respond(res, 404, "Sorry but this user is not found!");

//     req.user = user;
//     req.decodedToken = decoded;

//     next();
//   } catch (e: any) {
//     respond(res, 403, "Your token is either invalid or expired");
//   }
// };

// export const verifyAuthStateByCodeQueryAdmin = async (
//   req: any,
//   res: Response,
//   next: NextFunction,
// ): Promise<any> => {
//   try {
//     const { code } = req.query;
//     if (!code)
//       return respond(res, 403, "Your code is either invalid or expired");

//     const dCode = await Otp.getById(code);
//     const decoded: any = jwt.verify(
//       dCode!.token,
//       ENV.NODE_ENV === "production"
//         ? ENV.REFRESH_TOKEN_SEC
//         : ENV.DEV_REFRESH_TOKEN_SEC,
//     );
//     if (!decoded)
//       return respond(res, 403, "Your token is either invalid or expired");

//     const user = await AdminService.getById(decoded.id);
//     if (!user) return respond(res, 404, "Sorry but this user is not found!");

//     req.user = user;
//     req.decodedToken = decoded;

//     next();
//   } catch (e: any) {
//     respond(res, 403, "Your token is either invalid or expired");
//   }
// };

// export const verifyRefreshAuthStateByTokenQueryDriver = async (
//   req: any,
//   res: Response,
//   next: NextFunction,
// ): Promise<any> => {
//   try {
//     const { token } = req.query;
//     if (!token)
//       return respond(res, 403, "Your token is either invalid or expired");

//     const decoded: any = jwt.verify(
//       token,
//       ENV.NODE_ENV === "production"
//         ? ENV.REFRESH_TOKEN_SEC
//         : ENV.DEV_REFRESH_TOKEN_SEC,
//     );
//     if (!decoded)
//       return respond(res, 403, "Your token is either invalid or expired");

//     const user = await DriverService.getDriverById(decoded.id);
//     if (!user) return respond(res, 404, "Sorry but this user is not found!");

//     req.user = user;
//     req.decodedToken = decoded;

//     next();
//   } catch (e: any) {
//     respond(res, 403, "Your token is either invalid or expired");
//   }
// };

// export const verifyRefreshAuthStateByTokenQueryAdmin = async (
//   req: any,
//   res: Response,
//   next: NextFunction,
// ): Promise<any> => {
//   try {
//     const { token } = req.query;
//     if (!token)
//       return respond(res, 403, "Your token is either invalid or expired");

//     const decoded: any = jwt.verify(
//       token,
//       ENV.NODE_ENV === "production"
//         ? ENV.REFRESH_TOKEN_SEC
//         : ENV.DEV_REFRESH_TOKEN_SEC,
//     );
//     if (!decoded)
//       return respond(res, 403, "Your token is either invalid or expired");

//     const user = await AdminService.getById(decoded.id);
//     if (!user) return respond(res, 404, "Sorry but this user is not found!");

//     req.user = user;
//     req.decodedToken = decoded;

//     next();
//   } catch (e: any) {
//     respond(res, 403, "Your token is either invalid or expired");
//   }
// };
