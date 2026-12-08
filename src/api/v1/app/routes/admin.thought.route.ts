import { Router } from "express";
import { getAllThoughts } from "../controllers/admin.thought.controller";
import { validateGetAllThoughts } from "../../utils/validators/thought.validator";
import { PERMISSIONS } from "../../utils/permissions";
import authorizeAdmin from "../middlewares/authorize.admin";

const router = Router({ mergeParams: true });

// GET /thoughts?page=1&limit=20&category=suggest
router.get(
  "/thoughts",
  authorizeAdmin([PERMISSIONS.view.support]),
  validateGetAllThoughts,
  getAllThoughts,
);

export default router;
