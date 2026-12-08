import { Router } from "express";
import { verifyDriverAuthToken } from "../middlewares/auth.middleware";
import {
  sendThought,
  getRiderThoughts,
} from "../controllers/rider.thought.controller";
import {
  validateSendThought,
  validateGetUserThoughts,
} from "../../utils/validators/thought.validator";

const router = Router({ mergeParams: true });

// POST /thoughts -> send a thought
router.post("/thoughts", validateSendThought, sendThought);

// GET /thoughts -> get rider thoughts
router.get("/thoughts", validateGetUserThoughts, getRiderThoughts);

export default router;
