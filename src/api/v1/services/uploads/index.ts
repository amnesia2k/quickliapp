import { v2 as cloudinary } from "cloudinary";
import multer from "multer";
import { CloudinaryStorage } from "multer-storage-cloudinary";
import { FOLDERS } from "@/api/v1/constants/storage.constant";
import ENV from "@/api/v1/constants/env.constant";
import respond from "@/api/v1/utils/respond";
import { getID } from "@/api/v1/utils";
import { Request, ErrorRequestHandler, NextFunction, Response } from "express";

cloudinary.config({
  cloud_name: ENV.CLOUDINARY_CLOUD_NAME,
  api_key: ENV.CLOUDINARY_API_KEY,
  api_secret: ENV.CLOUDINARY_API_SECRET,
});

export const storage = new CloudinaryStorage({
  cloudinary: cloudinary,
  params: {
    folder: FOLDERS.uploads,
    // allowedFormats: ["jpg", "png", "mpa", "mp3"],
    // format: (req, file) => file.mimetype,
    // transformation: [{ width: 500, height: 500, crop: "limit" }],
    resource_type: "auto",
    public_id: (req: any, file) => getID(),
  },
} as any);

export const useUploadFile = multer({
  storage: storage,
  limits: { fileSize: 10 * 1000000 }, // n * 1 MB size limit
}).single("file");

export const useUploadFiles = multer({
  storage: storage,
  limits: { fileSize: 10 * 1000000 }, // n * 1 MB size limit
}).array("files");

export const useFileUploadErrorHandler: ErrorRequestHandler = (
  err,
  req: Request,
  res: Response,
  _next: NextFunction,
) => {
  console.log(err);

  if (err instanceof multer.MulterError) {
    if (err.code === "LIMIT_FILE_SIZE") {
      respond(res, 400, "File size exceeded its limit");
    } else {
      respond(res, 400, err.message);
    }
  } else {
    respond(res, 500, err.message, {
      ...err,
      dev_message:
        "Please contact the developer immediately if this error persists :)",
    });
  }
};
export default cloudinary;
