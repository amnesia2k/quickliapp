import { Router } from "express";
import {
  acceptCall,
  endCall,
  startCall,
} from "../controllers/driver.calls.controller";
import {
  validateAcceptCall,
  validateEndCall,
  validateStartCall,
} from "../../utils/validators/user.calls.validator";
// import { logger } from "../../utils/logger/logger.util";
// import ENV from "../../constants/env.constant";

const router = Router();

// if (ENV.NODE_ENV == "development") {
//   router.use("/", (req, res, next) => {
//     const originalSend = res.send;
//     res.send = function (body) {
//       logger.info(req.method, req.path, req.params);
//       logger.info("query", req.query);
//       logger.info("payload", req.body);
//       logger.info("response", body);
//       return originalSend.call(this, body);
//     };
//     next();
//   });
// }

router.post("/start", validateStartCall, startCall);
router.post("/accept", validateAcceptCall, acceptCall);
router.post("/end", validateEndCall, endCall);

export default router;
