import { Router } from "express";
import {
  getFavourites,
  getTopRatedOutlets,
  markFavourite,
  unmarkFavourite,
} from "../controllers/user.favourite.controller";
import {
  validateMarkAsFavourite,
  validateUnmarkAsFavourite,
} from "../../utils/validators/user.validators";

const router = Router();

router.post("/:outletId", validateMarkAsFavourite, markFavourite);
router.delete("/:outletId", validateUnmarkAsFavourite, unmarkFavourite);
router.get("/", getFavourites);
router.get("/top-rated", getTopRatedOutlets);

export default router;
