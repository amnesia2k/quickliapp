import { Request, Response } from "express";
import respond from "../../utils/respond";
import DriverCallsService from "../../services/drivers/drivers.calls.service";

export const startCall = async (req: Request, res: Response) => {
  const { recieverId } = req.body;

  const call = await DriverCallsService.startCall(req.user, recieverId);

  respond(res, 200, "Call started successfully", call);
};

export const acceptCall = async (req: Request, res: Response) => {
  const { senderId } = req.body;

  const call = await DriverCallsService.acceptCall(req.user, senderId);

  respond(res, 200, call.message);
};

export const endCall = async (req: Request, res: Response) => {
  const { callID } = req.body;

  const call = await DriverCallsService.endCall(req.user, callID);

  respond(res, 200, call.message);
};
