import { Request, Response } from "express";
import RideRequestService from "../../services/riderequests/riderequests.service";
import respond from "../../utils/respond";

export const getAll = async (req: Request, res: Response) => {
  const requests = await RideRequestService.getAll(req.user._id);
  respond(res, 200, "All Ride Requests", requests);
};

export const getById = async (req: Request, res: Response) => {
  const rideRequest = await RideRequestService.getById(req.params.requestId);
  respond(res, 200, "Ride Request found", rideRequest);
};

export const create = async (req: Request, res: Response) => {
  const rideRequest = await RideRequestService.create({
    driverId: req.body.driverId,
    userId: req.user._id,
    paymentMethod: req.body.paymentMethod,
    price: req.body.price,
    pickup: req.body.pickup,
    dropoff: req.body.dropoff,
    rideType: req.body.rideType,
    requestedAt: req.body.requestedAt,
    orderId: req.body.orderId,
  } as any);
  respond(res, 201, "Ride Request created", rideRequest);
};

export const remove = async (req: Request, res: Response) => {
  const result = await RideRequestService.delete(
    req.user._id,
    req.params.requestId,
  );
  respond(res, 200, "Ride Request deleted", result);
};

export const acceptRide = async (req: Request, res: Response) => {
  const result = await RideRequestService.acceptRide(req.user._id, {
    requestId: req.body.requestId || req.params.requestId,
    location: req.body.location,
  });
  respond(res, 200, "Ride accepted", result);
};

export const rejectRide = async (req: Request, res: Response) => {
  await RideRequestService.rejectRide({
    requestId: req.body.requestId || req.params.requestId,
    driverId: req.user._id,
  });
  respond(res, 200, "Ride Request cancelled");
};
