import { Router } from "express";
import { verifyAuthToken } from "../middlewares/auth.middleware";
import {
  sendThought,
  getUserThoughts,
} from "../controllers/user.thought.controller";
import {
  validateSendThought,
  validateGetUserThoughts,
} from "../../utils/validators/thought.validator";

const router = Router({ mergeParams: true });

// User authentication required
router.use(verifyAuthToken);

// POST /thoughts -> send a thought
router.post("/thoughts", validateSendThought, sendThought);

// GET /thoughts?page=1&limit=20 -> get user thoughts
router.get("/thoughts", validateGetUserThoughts, getUserThoughts);

export default router;
