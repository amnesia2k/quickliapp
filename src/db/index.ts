import { NODE_ENV } from "@/api/v1/constants";
import mongoose from "mongoose";
import ENV from "@/api/v1/constants/env.constant";
import logger from "@/api/v1/utils/logger/logger.util";
import admin, { firestore } from "firebase-admin";
import "./redis";

const initialize = async () => {
  const uri = ENV.DB_URI;

  try {
    await mongoose.connect(uri);
    logger.info(`Connected to database at ${uri} in ${ENV.NODE_ENV} mode`);
  } catch (error) {
    logger.error(`Error connecting to database: ${error}`);
    throw error;
  }
};

export default initialize;
// const serviceAccount = JSON.parse(
//   ENV.NODE_ENV === NODE_ENV.prod
//     ? ENV.FIREBASE_PROD_SERVICE_ACCOUNT!
//     : ENV.FIREBASE_DEV_SERVICE_ACCOUNT!,
// );

// const databaseURL =
//   ENV.NODE_ENV === NODE_ENV.prod
//     ? ENV.FIREBASE_PROD_DB_URL
//     : ENV.FIREBASE_DEV_DB_URL;

const serviceAccount = require("../../admin.config.json");
// const databaseURL =

admin.initializeApp({
  credential: admin.credential.cert(serviceAccount),
  // databaseURL,
  // databaseAuthVariableOverride: {
  //   uid: "my-service-worker",
  // },
});

// export const db = admin.firestore();
// export const auth = admin.auth();
// export const FDB = admin.database();
export const fieldValue = firestore.FieldValue;

export { admin };
