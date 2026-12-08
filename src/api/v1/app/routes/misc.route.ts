import { Router } from "express";
import { allBusinessExport } from "../controllers/business.controller";

const router = Router();

router.get("/businesses", allBusinessExport);

export default router;
