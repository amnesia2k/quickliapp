import { S3Client } from "@aws-sdk/client-s3";
import multer from "multer";
import multerS3 from "multer-s3";
import { FOLDERS } from "@/api/v1/constants/storage.constant";
import ENV from "@/api/v1/constants/env.constant";
import respond from "@/api/v1/utils/respond";
import { getID } from "@/api/v1/utils";
import {
  Request,
  ErrorRequestHandler,
  NextFunction,
  Response,
  RequestHandler,
} from "express";
import path from "path";

export const s3Client = new S3Client({
  region: ENV.AWS_REGION!,
  credentials: {
    accessKeyId: ENV.AWS_ACCESS_KEY_ID!,
    secretAccessKey: ENV.AWS_SECRET_ACCESS_KEY!,
  },
});

// S3 Storage configuration
export const s3Storage = multerS3({
  s3: s3Client,
  bucket: ENV.AWS_BUCKET_NAME!,
  acl: "public-read", // Make files publicly accessible
  contentType: multerS3.AUTO_CONTENT_TYPE,
  key: (req: any, file, cb) => {
    // Generate unique filename with original extension
    const fileExtension = path.extname(file.originalname);
    const fileName = `${getID()}${fileExtension}`;
    const filePath = `${FOLDERS.uploads}/${fileName}`;
    cb(null, filePath);
  },
  metadata: (req: any, file, cb) => {
    cb(null, {
      fieldName: file.fieldname,
      originalName: file.originalname,
      uploadedAt: new Date().toISOString(),
    });
  },
});

// Alternative storage with more control over file types and transformations
export const s3StorageAdvanced = multerS3({
  s3: s3Client,
  bucket: ENV.AWS_BUCKET_NAME!,
  acl: "public-read",
  contentType: (req: any, file, cb) => {
    // Set content type based on file type
    if (file.mimetype.startsWith("image/")) {
      cb(null, file.mimetype);
    } else if (file.mimetype.startsWith("video/")) {
      cb(null, file.mimetype);
    } else if (file.mimetype.startsWith("audio/")) {
      cb(null, file.mimetype);
    } else if (file.mimetype === "application/pdf") {
      cb(null, "application/pdf");
    } else {
      cb(null, "application/octet-stream");
    }
  },
  key: (req: any, file, cb) => {
    const fileExtension = path.extname(file.originalname);
    const fileName = `${getID()}${fileExtension}`;

    // Organize files by type in different folders
    let folder = FOLDERS.uploads as string;
    if (file.mimetype.startsWith("image/")) {
      folder = `${FOLDERS.uploads}/images`;
    } else if (file.mimetype.startsWith("video/")) {
      folder = `${FOLDERS.uploads}/videos`;
    } else if (file.mimetype.startsWith("audio/")) {
      folder = `${FOLDERS.uploads}/audio`;
    } else if (file.mimetype === "application/pdf") {
      folder = `${FOLDERS.uploads}/documents`;
    }

    const filePath = `${folder}/${fileName}`;
    cb(null, filePath);
  },
  metadata: (req: any, file, cb) => {
    cb(null, {
      fieldName: file.fieldname,
      originalName: file.originalname,
      uploadedAt: new Date().toISOString(),
      userId: req.user?.id || "anonymous",
    });
  },
});

// File filter function to control allowed file types
const fileFilter = (
  req: any,
  file: Express.Multer.File,
  cb: multer.FileFilterCallback,
) => {
  // Define allowed file types
  const allowedImageTypes = [
    "image/jpeg",
    "image/png",
    "image/gif",
    "image/webp",
  ];
  const allowedVideoTypes = [
    "video/mp4",
    "video/mpeg",
    "video/quicktime",
    "video/webm",
  ];
  const allowedAudioTypes = [
    "audio/mpeg",
    "audio/mp3",
    "audio/wav",
    "audio/ogg",
  ];
  const allowedDocumentTypes = [
    "application/pdf",
    "application/msword",
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  ];

  const allowedTypes = [
    ...allowedImageTypes,
    ...allowedVideoTypes,
    ...allowedAudioTypes,
    ...allowedDocumentTypes,
  ];

  if (allowedTypes.includes(file.mimetype)) {
    cb(null, true);
  } else {
    cb(new Error(`File type ${file.mimetype} is not allowed`));
  }
};

// Multer configurations
export const useUploadFile = multer({
  storage: s3Storage,
  limits: {
    fileSize: 10 * 1000000, // 10 MB size limit
    files: 1,
  },
  fileFilter: fileFilter,
}).single("file");

export const useUploadFiles = multer({
  storage: s3Storage,
  limits: {
    fileSize: 10 * 1000000, // 10 MB size limit per file
    files: 5, // Maximum 5 files
  },
  fileFilter: fileFilter,
}).array("files", 5);

// Advanced upload with different storage configuration
export const useUploadFileAdvanced = multer({
  storage: s3StorageAdvanced,
  limits: {
    fileSize: 50 * 1000000, // 50 MB size limit
    files: 1,
  },
  fileFilter: fileFilter,
}).single("file");

export const useUploadFilesAdvanced = multer({
  storage: s3StorageAdvanced,
  limits: {
    fileSize: 50 * 1000000, // 50 MB size limit per file
    files: 10, // Maximum 10 files
  },
  fileFilter: fileFilter,
}).array("files", 10);

// Profile picture specific upload (smaller size, only images)
export const useUploadProfilePicture = multer({
  storage: multerS3({
    s3: s3Client,
    bucket: ENV.AWS_BUCKET_NAME!,
    acl: "public-read",
    contentType: multerS3.AUTO_CONTENT_TYPE,
    key: (req: any, file, cb) => {
      const fileExtension = path.extname(file.originalname);
      const fileName = `profile-${getID()}${fileExtension}`;
      const filePath = `${FOLDERS.uploads}/profiles/${fileName}`;
      cb(null, filePath);
    },
  }),
  limits: {
    fileSize: 5 * 1000000, // 5 MB size limit for profile pictures
  },
  fileFilter: (
    req: any,
    file: Express.Multer.File,
    cb: multer.FileFilterCallback,
  ) => {
    const allowedTypes = ["image/jpeg", "image/png", "image/gif", "image/webp"];
    if (allowedTypes.includes(file.mimetype)) {
      cb(null, true);
    } else {
      cb(
        new Error(
          "Only image files (JPEG, PNG, GIF, WEBP) are allowed for profile pictures",
        ),
      );
    }
  },
}).single("profilePicture");

// Error handler for file upload errors
export const useFileUploadErrorHandler: ErrorRequestHandler = (
  err,
  req: Request,
  res: Response,
  _next: NextFunction,
) => {
  console.log("File upload error:", err);

  if (err instanceof multer.MulterError) {
    switch (err.code) {
      case "LIMIT_FILE_SIZE":
        respond(res, 400, "File size exceeded its limit");
        break;
      case "LIMIT_FILE_COUNT":
        respond(res, 400, "Too many files uploaded");
        break;
      case "LIMIT_UNEXPECTED_FILE":
        respond(res, 400, "Unexpected field name for file upload");
        break;
      default:
        respond(res, 400, err.message);
    }
  } else if (
    err.message.includes("File type") &&
    err.message.includes("not allowed")
  ) {
    respond(res, 400, err.message);
  } else {
    respond(res, 500, err.message, {
      ...err,
      dev_message:
        "Please contact the developer immediately if this error persists :)",
    });
  }
};

// Utility functions for S3 operations
export const getS3FileUrl = (key: string): string => {
  return `https://${ENV.AWS_BUCKET_NAME}.s3.${ENV.AWS_REGION!}.amazonaws.com/${key}`;
};

// Helper function to delete files from S3
import { DeleteObjectCommand } from "@aws-sdk/client-s3";

export const deleteS3File = async (key: string): Promise<boolean> => {
  try {
    const command = new DeleteObjectCommand({
      Bucket: ENV.AWS_BUCKET_NAME!,
      Key: key,
    });

    await s3Client.send(command);
    console.log(`Successfully deleted file: ${key}`);
    return true;
  } catch (error) {
    console.error(`Error deleting file ${key}:`, error);
    return false;
  }
};

// Helper function to check if file exists in S3
import { HeadObjectCommand } from "@aws-sdk/client-s3";

export const s3FileExists = async (key: string): Promise<boolean> => {
  try {
    const command = new HeadObjectCommand({
      Bucket: ENV.AWS_BUCKET_NAME!,
      Key: key,
    });

    await s3Client.send(command);
    return true;
  } catch (error) {
    return false;
  }
};

// Export S3 client for advanced` operations
export default s3Client;
