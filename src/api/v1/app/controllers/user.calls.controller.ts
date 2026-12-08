import { Request, Response } from "express";
import UserCallsService from "../../services/users/user.calls.service";
import respond from "../../utils/respond";

export const startCall = async (req: Request, res: Response) => {
  const { recieverId } = req.body;

  const call = await UserCallsService.startCall(req.user, recieverId);

  respond(res, 200, "Call started successfully", call);
};

export const acceptCall = async (req: Request, res: Response) => {
  const { senderId } = req.body;

  const call = await UserCallsService.acceptCall(req.user, senderId);

  respond(res, 200, call.message);
};

export const endCall = async (req: Request, res: Response) => {
  const { callID } = req.body;

  const call = await UserCallsService.endCall(req.user, callID);

  respond(res, 200, call.message);
};
