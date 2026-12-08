import respond from "@/api/v1/utils/respond";
import { getS3FileUrl } from "../../services/uploads/s3";

export const uploadMany = (req, res) => {
  if (!req.files || !Array.isArray(req.files) || req.files.length === 0) {
    return respond(res, 400, "No files were uploaded.", { urls: [] });
  }

  //   console.log(req.files);
  const urls = req.files.map((file) => getS3FileUrl(file.key));

  return respond(res, 200, "Files uploaded successfully.", { urls });
};
