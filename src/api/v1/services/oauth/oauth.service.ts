import { OAuth2Client } from "google-auth-library";
import jwt from "jsonwebtoken";
import User, { IUser } from "@/api/v1/models/User.model";
import { CustomError } from "../../utils";
import AuthService from "../auth/auth.service";
import { Roles } from "../../constants/roles.constant";

class OAuthService {
  private googleClient: OAuth2Client;

  constructor() {
    this.googleClient = new OAuth2Client(process.env.GOOGLE_CLIENT_ID);
  }

  async googleLogin(idToken: string): Promise<{ message: string; user: any }> {
    try {
      // Verify Google ID token
      const ticket = await this.googleClient.verifyIdToken({
        idToken,
        audience: process.env.GOOGLE_CLIENT_ID,
      });

      const payload = ticket.getPayload();
      if (!payload) {
        throw new CustomError("Invalid Google token", 400);
      }

      const { sub: googleId, email, name, picture } = payload;

      // Check if user exists by googleId or email
      let user = await User.findOne({
        $or: [{ googleId }, { email, emailVerified: true }],
      });

      let message = "User logged in successfully";

      if (!user) {
        // Create new user
        user = await User.create({
          googleId,
          email,
          fullname: name,
          profilePicture: picture,
          emailVerified: true,
          provider: "google",
          socialLogin: true,
          role: "customer",
        });
        message = "User created successfully";
      } else if (!user.googleId) {
        // Link existing account with Google
        user.googleId = googleId as string;
        user.socialLogin = true;
        if (!user.profilePicture && picture)
          user.profilePicture = picture as string;
        await user.save();
      }

      // Generate tokens using your existing AuthService
      const tokens = await AuthService.generateAuthToken(user, Roles.user);
      const userData = { ...user.toJSON(), ...tokens };

      return {
        message,
        user: userData,
      };
    } catch (error) {
      console.error("Google login error:", error);
      throw new CustomError("Google authentication failed", 400);
    }
  }

  async appleLogin(
    identityToken: string,
  ): Promise<{ message: string; user: any }> {
    try {
      // Decode Apple identity token (you'll need to verify the signature in production)
      const decoded = jwt.decode(identityToken) as any;

      if (!decoded) {
        throw new CustomError("Invalid Apple token", 400);
      }

      const { sub: appleId, email } = decoded;

      // Check if user exists by appleId or email
      let user = await User.findOne({
        $or: [{ appleId }, { email, emailVerified: true }],
      });

      let message = "User logged in successfully";

      if (!user) {
        // Create new user
        user = await User.create({
          appleId,
          email: email || undefined, // Apple might not provide email
          fullname: "Apple User", // Apple doesn't always provide name
          emailVerified: !!email,
          provider: "apple",
          socialLogin: true,
          role: "customer",
        });
        message = "User created successfully";
      } else if (!user.appleId) {
        // Link existing account with Apple
        user.appleId = appleId;
        user.socialLogin = true;
        await user.save();
      }

      // Generate tokens using your existing AuthService
      const tokens = await AuthService.generateAuthToken(user, Roles.user);
      const userData = { ...user.toJSON(), ...tokens };

      return {
        message,
        user: userData,
      };
    } catch (error) {
      console.error("Apple login error:", error);
      throw new CustomError("Apple authentication failed", 400);
    }
  }

  // Link social account to existing user
  async linkSocialAccount(
    userId: string,
    provider: "google" | "apple",
    token: string,
  ) {
    const user = await User.findById(userId);
    if (!user) {
      throw new CustomError("User not found", 404);
    }

    if (provider === "google") {
      const ticket = await this.googleClient.verifyIdToken({
        idToken: token,
        audience: process.env.GOOGLE_CLIENT_ID,
      });

      const payload = ticket.getPayload();
      if (!payload) {
        throw new CustomError("Invalid Google token", 400);
      }

      // Check if Google account is already linked to another user
      const existingUser = await User.findOne({
        googleId: payload.sub,
        _id: { $ne: userId },
      });
      if (existingUser) {
        throw new CustomError(
          "Google account is already linked to another user",
          409,
        );
      }

      user.googleId = payload.sub;
      if (!user.profilePicture && payload.picture)
        user.profilePicture = payload.picture;
    }

    if (provider === "apple") {
      const decoded = jwt.decode(token) as any;
      if (!decoded) {
        throw new CustomError("Invalid Apple token", 400);
      }

      // Check if Apple account is already linked to another user
      const existingUser = await User.findOne({
        appleId: decoded.sub,
        _id: { $ne: userId },
      });
      if (existingUser) {
        throw new CustomError(
          "Apple account is already linked to another user",
          409,
        );
      }

      user.appleId = decoded.sub;
    }

    user.socialLogin = true;
    await user.save();

    return {
      message: `${provider} account linked successfully`,
      user: user.toJSON(),
    };
  }
}

const oAuthService = new OAuthService();
export default oAuthService;
