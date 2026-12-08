import GoogleMapsService from "../googlemaps/googlemaps.service";
import {
  DistanceMatrixRequestDto,
  GeocodeRequestDto,
} from "../googlemaps/googlemaps.dtos";
import { ILocation } from "../../utils/types/location.type";
import {
  MapsAutocompleteSuggestion,
  MapsPlaceDetails,
  MapsAddressComponent,
  MapsGeocodeResult,
} from "./maps.types";
import IMapsService from "./maps.interface";
import logger from "../../utils/logger/logger.util";
import CacheManager from "../cache/cache.manager";

class MapsServiceImpl implements IMapsService {
  async autocomplete(query: string): Promise<MapsAutocompleteSuggestion[]> {
    const res = await GoogleMapsService.autocomplete(query);
    // Map Google response to MapsAutocompleteSuggestion[]
    return (
      res.data?.suggestions?.map((s: any) => ({
        placeId: s.placePrediction?.placeId ?? null,
        mainText: s.placePrediction?.structuredFormat?.mainText?.text ?? null,
        secondaryText:
          s.placePrediction?.structuredFormat?.secondaryText?.text ?? null,
      })) ?? []
    );
  }

  async placeDetails(placeId: string): Promise<MapsPlaceDetails | null> {
    const res = await GoogleMapsService.placeDetails(placeId);
    const data = res.data;
    if (!data) return null;

    const addressComponents: MapsAddressComponent[] = (
      data.addressComponents || []
    ).map((c: any) => ({
      longText: c.longText,
      shortText: c.shortText,
      types: c.types,
      languageCode: c.languageCode,
    }));

    // Extract state, city (LGA or similar), and country from address components
    const stateComp = addressComponents.find((c) =>
      c.types?.includes("administrative_area_level_1"),
    );
    // City logic: prefer administrative_area_level_3, then locality, then route, then administrative_area_level_2
    const cityComp =
      addressComponents.find((c) =>
        c.types?.includes("administrative_area_level_3"),
      ) ||
      addressComponents.find((c) => c.types.includes("locality")) ||
      addressComponents.find((c) => c.types.includes("route")) ||
      addressComponents.find((c) =>
        c.types?.includes("administrative_area_level_2"),
      );
    const countryComp = addressComponents.find((c) =>
      c.types?.includes("country"),
    );

    const location: MapsPlaceDetails = {
      lat: data.location?.latitude,
      lng: data.location?.longitude,
      address: data.formattedAddress,
      state: stateComp?.longText || "",
      city: cityComp?.longText || "",
      country: countryComp?.longText || "",
      addressComponents,
      raw: data,
    };
    return location;
  }

  async placeDetailsCached(placeId: string): Promise<MapsPlaceDetails | null> {
    const cacheKey = `maps:${JSON.stringify({ placeId })}`;
    return CacheManager.wrap(
      cacheKey,
      () => this.placeDetails(placeId),
      86400 * 30, // 30 days
    );
  }

  async geocode(params: GeocodeRequestDto): Promise<MapsGeocodeResult | null> {
    const res = await GoogleMapsService.geocode(params);
    const result = res.data?.results?.[0];
    if (!result) return null;

    const addressComponents: MapsAddressComponent[] = (
      result.address_components || []
    ).map((c: any) => ({
      longText: c.long_name,
      shortText: c.short_name,
      types: c.types,
      languageCode: "", // Not always available in geocode
    }));

    // Extract state, city (LGA or similar), and country from address components
    const stateComp = addressComponents.find((c) =>
      c.types.includes("administrative_area_level_1"),
    );
    // City logic: prefer administrative_area_level_3, then locality, then route, then administrative_area_level_2
    const cityComp =
      addressComponents.find((c) =>
        c.types.includes("administrative_area_level_3"),
      ) ||
      addressComponents.find((c) => c.types.includes("locality")) ||
      addressComponents.find((c) => c.types.includes("route")) ||
      addressComponents.find((c) =>
        c.types.includes("administrative_area_level_2"),
      );
    const countryComp = addressComponents.find((c) =>
      c.types.includes("country"),
    );

    const location: MapsGeocodeResult = {
      lat: result.geometry.location.lat,
      lng: result.geometry.location.lng,
      address: result.formatted_address,
      state: stateComp?.longText || "",
      city: cityComp?.longText || "",
      country: countryComp?.longText || "",
      addressComponents,
      raw: result,
    };
    return location;
  }

  async geocodeCached(
    params: GeocodeRequestDto,
  ): Promise<MapsGeocodeResult | null> {
    const cacheKey = `maps:${JSON.stringify(params)}`;
    return CacheManager.wrap(
      cacheKey,
      () => this.geocode(params),
      86400, // 1 day
    );
  }

  /**
   * Wrapper around GoogleMapsService.computeRouteMatrix
   * Computes travel distances and durations using Google Routes API.
   * @param params DistanceMatrixRequestDto
   */
  async computeRouteMatrix(params: DistanceMatrixRequestDto) {
    const res = await GoogleMapsService.computeRouteMatrix(params);
    // You may adjust this to do data extraction/formatting as desired.
    return res.data;
  }

  async computeRouteMatrixCached(params: DistanceMatrixRequestDto) {
    const cacheKey = `maps:${JSON.stringify(params)}`;
    return CacheManager.wrap(
      cacheKey,
      () => this.computeRouteMatrix(params),
      360, // 6 minutes
    );
  }
}

const MapsService = new MapsServiceImpl();
export default MapsService;
