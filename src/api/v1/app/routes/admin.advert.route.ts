import { Router } from "express";
import {
  createAdvert,
  deleteAllAdverts,
  getAllAdverts,
} from "../controllers/admin.advert.controller";
import { validateCreateAdvert } from "../../utils/validators/admin.advert.validator";
import { PERMISSIONS } from "../../utils/permissions";
import authorizeAdmin from "../middlewares/authorize.admin";

const router = Router({ mergeParams: true });

router.use(authorizeAdmin([PERMISSIONS.view.products]));

router.get("/", getAllAdverts);

router.use(authorizeAdmin([PERMISSIONS.manage.products]));

router.post("/", validateCreateAdvert, createAdvert);
router.delete("/", deleteAllAdverts);

export default router;
