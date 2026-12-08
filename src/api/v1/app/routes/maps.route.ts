import { Router } from "express";
import {
  getAutocompleteSuggestions,
  getPlaceDetails,
  geocode,
} from "../controllers/maps.controller";
// import { verifyAuthTokenAll } from "../middlewares/auth.middleware";

const router = Router();

// router.use(verifyAuthTokenAll);
router.get("/autocomplete", getAutocompleteSuggestions);
router.get("/place-details/:placeId", getPlaceDetails);
router.post("/geocode", geocode);

export default router;
