import { Request, Response } from "express";
import MapsService from "../../services/maps/maps.service";
import respond from "../../utils/respond";

/**
 * Get autocomplete suggestions for a query string.
 * @route GET /api/v1/maps/autocomplete
 * @query {string} query - The search query for autocomplete.
 */
export const getAutocompleteSuggestions = async (
  req: Request,
  res: Response,
) => {
  const { query } = req.query;
  if (!query || typeof query !== "string") {
    return respond(res, 400, "Missing or invalid query parameter.");
  }
  const suggestions = await MapsService.autocomplete(query);
  respond(
    res,
    200,
    "Autocomplete suggestions fetched successfully.",
    suggestions,
  );
};

/**
 * Get place details by placeId.
 * @route GET /api/v1/maps/place-details/:placeId
 * @param {string} placeId - The Google Maps place ID.
 */
export const getPlaceDetails = async (req: Request, res: Response) => {
  const { placeId } = req.params;
  if (!placeId || typeof placeId !== "string") {
    return respond(res, 400, "Missing or invalid placeId parameter.");
  }
  const details = await MapsService.placeDetailsCached(placeId);
  if (!details) {
    return respond(res, 404, "Place details not found.");
  }
  respond(res, 200, "Place details fetched successfully.", details);
};

/**
 * Geocode an address or coordinates.
 * @route POST /api/v1/maps/geocode
 * @body {object} params - The geocode request parameters.
 */
export const geocode = async (req: Request, res: Response) => {
  const params = req.body;
  if (!params || typeof params !== "object") {
    return respond(res, 400, "Missing or invalid geocode parameters.");
  }
  const result = await MapsService.geocodeCached(params);
  if (!result) {
    return respond(res, 404, "Geocode result not found.");
  }
  respond(res, 200, "Geocode result fetched successfully.", result);
};
