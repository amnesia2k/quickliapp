import { body } from "express-validator";
import { checkErrors } from ".";

const validateStartCall = [
  body("recieverId").notEmpty().withMessage("Reciever ID is required"),
  checkErrors,
];

const validateAcceptCall = [
  body("senderId").notEmpty().withMessage("Sender ID is required"),
  checkErrors,
];

const validateEndCall = [
  body("callID").notEmpty().withMessage("Call ID is required"),
  checkErrors,
];

export { validateStartCall, validateAcceptCall, validateEndCall };
