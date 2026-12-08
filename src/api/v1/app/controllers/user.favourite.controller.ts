import { Request, Response } from "express";
import UserFavouriteService from "@/api/v1/services/user/user.favourite.service";
import respond from "@/api/v1/utils/respond";

export const markFavourite = async (req: Request, res: Response) => {
  const userId = req.user._id;
  const { outletId } = req.params;
  const data = await UserFavouriteService.addToFavourites(userId, outletId);
  respond(res, 201, "Outlet marked as favourite", data);
};

export const unmarkFavourite = async (req: Request, res: Response) => {
  const userId = req.user._id;
  const { outletId } = req.params;
  const data = await UserFavouriteService.removeFromFavourites(
    userId,
    outletId,
  );
  respond(res, 200, "Outlet unmarked as favourite", data);
};

export const getFavourites = async (req: Request, res: Response) => {
  const userId = req.user._id;
  const page = Number(req.query.page) || 1;
  const limit = Number(req.query.limit) || 10;

  const favourites = await UserFavouriteService.getFavouriteOutlets(
    userId,
    page,
    limit,
  );

  respond(res, 200, "Favourite outlets retrieved", favourites);
};

export const getTopRatedOutlets = async (req: Request, res: Response) => {
  const userId = req.user._id;
  const page = Number(req.query.page) || 1;
  const limit = Number(req.query.limit) || 10;

  const outlets = await UserFavouriteService.getTopRatedOutlets(
    page,
    limit,
    userId,
  );

  respond(res, 200, "Top rated outlets retrieved", outlets);
};
