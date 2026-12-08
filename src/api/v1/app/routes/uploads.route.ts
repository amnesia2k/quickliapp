import { Router } from "express";
import { uploadMany } from "../controllers/uploads.controller";
import { useUploadFiles } from "../../services/uploads/s3";

const router = Router();

router.post("/", useUploadFiles, uploadMany);

export default router;
