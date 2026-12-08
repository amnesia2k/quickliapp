import { Router } from "express";
import {
  getAll,
  getById,
  create,
  acceptRide,
  rejectRide,
} from "../controllers/riderequests.controller";
// import { validateSomeRideRequest } from "../../utils/validators/riderequest.validator";
import { verifyDriverAuthToken } from "../middlewares/auth.middleware";

const router = Router();

router.get("/", getAll);
router.get("/:requestId", getById);

router.post("/", create);

router.post("/:requestId/accept", acceptRide);
router.post("/:requestId/reject", rejectRide);

export default router;
