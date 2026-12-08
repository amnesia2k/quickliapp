import { Router } from "express";
import { getActiveAdverts } from "../controllers/user.advert.controller";

const router = Router();

router.get("/", getActiveAdverts);
export default router;
