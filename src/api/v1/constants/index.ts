/**
 * JwtType is a constant which helps to keep the state of our tokens.
 */
// export enum JwtTokenType {
//   auth = "user_auth",
//   refresh = "user_refresh",
//   verification = "user_verification",
//   passwordReset = "pass_reset",
// }

export enum NODE_ENV {
  dev = "development",
  prod = "production",
  uat = "uat",
}

// enum ResponseMessages {
//         success = 'Succesfully created',
//         updated = 'Succesfully updated'
// }

export const EXPIRY_DATES = {
  admin: {
    access: "1d",
    refresh: "7d",
  },
  user: {
    access: "7d",
    refresh: "14d",
  },
  driver: {
    access: "7d",
    refresh: "14d",
  },
  staff: {
    access: "1d",
    refresh: "5d",
  },
  vendor: {
    access: "5d",
    refresh: "10d",
  },
  default: {
    access: "1d",
    refresh: "7d",
  },
};

export const isDev = process.env.NODE_ENV === NODE_ENV.dev;
export const isProd = process.env.NODE_ENV === NODE_ENV.prod;
export const isUat = process.env.NODE_ENV === NODE_ENV.uat;
export const isLocal = process.argv.includes("--local");
