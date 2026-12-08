import { Router } from "express";
import {
  deleteAllSettings,
  getSettings,
  getGeneralSettings,
  getPromotionSettings,
  updateSettings,
  updateGeneralSettings,
  updatePromotionSettings,
} from "../controllers/settings.controller";
import {
  validateUpdatePromotionSettings,
  validateUpdateGeneralSettings,
  validateUpdateSettings,
} from "../../utils/validators/settings.validators";

const router = Router({ mergeParams: true });

router.get("/", getSettings);
router.get("/general", getGeneralSettings);
router.get("/promotion", getPromotionSettings);
router.patch("/", validateUpdateSettings, updateSettings);
router.patch("/general", validateUpdateGeneralSettings, updateGeneralSettings);
router.patch(
  "/promotion",
  validateUpdatePromotionSettings,
  updatePromotionSettings,
);
router.delete("/all", deleteAllSettings);

export default router;
