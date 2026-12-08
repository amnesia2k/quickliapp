import jwt from "jsonwebtoken";
import { IUser } from "../../models/User.model";
import ENV from "../../constants/env.constant";
import { IVendor } from "../../models/Vendor.model";
import { IStaff } from "../../models/Staff.model";
import { Roles } from "../../constants/roles.constant";
import { IDriver } from "../../models/Driver.model";
import { IAdmin } from "../../models/Admin.model";
import { EXPIRY_DATES, isProd } from "../../constants";
import logger from "../../utils/logger/logger.util";

type IAuthUser = IUser | IVendor | IStaff | IDriver | IAdmin;
class IAuthService {
  async generateVerificationToken(user: IUser) {
    const token = jwt.sign({ _id: user._id }, ENV.VERIFICATION_TOKEN_SEC, {
      expiresIn: 60 * 5, // expire time is very important for verifications
    });
    return token;
  }

  // this method generates a new token for a user
  async generateAuthToken(user: IAuthUser, role: string = Roles.user) {
    const accessToken = jwt.sign(
      { _id: user._id.toString(), role },
      ENV.ACCESS_TOKEN_SEC,
      {
        expiresIn: EXPIRY_DATES[role].access,
      },
    );
    const refreshToken = jwt.sign(
      { _id: user._id.toString(), role },
      ENV.REFRESH_TOKEN_SEC,
      {
        expiresIn: EXPIRY_DATES[role].refresh,
      },
    );

    // user.tokens = user.tokens.concat({ accessToken, refreshToken });
    // await user.save();

    // Use Document.updateOne(update) — filter is implicit (the document's _id).
    // Do NOT pass { _id: user._id } as the first arg; on a document instance
    // the signature is (update, options), so that would be treated as the
    // update payload and $push would be silently swallowed as options.
    // $slice: -5 keeps only the 5 most recent token pairs.
    await user.updateOne({
      $push: {
        tokens: {
          $each: [{ accessToken, refreshToken }],
          // $slice: isProd ? -5 : -10,
        },
      },
    });

    return { accessToken, refreshToken };
  }

  async refreshAuthToken(user: IAuthUser, role: string = Roles.user) {
    const tokens = await this.generateAuthToken(user, role);
    const obscuredUser = user.toJSON();
    return { ...obscuredUser, ...tokens };
  }
}

const AuthService = new IAuthService();
export default AuthService;
