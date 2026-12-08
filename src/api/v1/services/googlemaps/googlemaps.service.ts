import axios, { AxiosInstance } from "axios";
import ENV from "../../constants/env.constant";
import {
  AutocompleteResponse,
  GeocodeResponse,
  PlaceDetailsResponse,
} from "./googlemaps.types";
import { replaceDynamicUrl } from "../../utils/url";
import { DistanceMatrixRequestDto, GeocodeRequestDto } from "./googlemaps.dtos";

class GoogleMapsServiceImpl {
  gMapsApiBaseUrl = "https://maps.googleapis.com/maps/api/";
  placesV1ApiBaseUrl = "https://places.googleapis.com/v1/";
  placesApiBaseUrl = "https://places.googleapis.com/";
  routesApiBaseUrl = "https://routes.googleapis.com/";

  private gMapsApi: AxiosInstance;
  private placesApi: AxiosInstance;
  private placesV1Api: AxiosInstance;
  private routesApi: AxiosInstance;
  private gMapsApiKey = ENV.GOOGLE_MAPS_API_KEY;

  endpoint = {
    places: {
      autocomplete: "/places:autocomplete",
      details: "/places/:placeId",
    },
    // google maps routes api
    routes: {
      getRoute: "/directions/v2:computeRoutes",
      getRouteMatrix: "/distanceMatrix/v2:computeRouteMatrix",
    },
    geocoding: {
      geocode: "/geocode/json",
    },
  };

  placesDefaultHeader = {
    "X-Goog-Api-Key": this.gMapsApiKey,
  };

  constructor() {
    this.gMapsApi = axios.create({
      baseURL: this.gMapsApiBaseUrl,
      params: {
        key: this.gMapsApiKey,
      },
    });
    this.placesApi = axios.create({
      baseURL: this.placesApiBaseUrl,
      params: {
        key: this.gMapsApiKey,
      },
      headers: this.placesDefaultHeader,
    });
    this.placesV1Api = axios.create({
      baseURL: this.placesV1ApiBaseUrl,
      params: {
        key: this.gMapsApiKey,
      },
      headers: this.placesDefaultHeader,
    });
    this.routesApi = axios.create({
      baseURL: this.routesApiBaseUrl,
      params: {
        key: this.gMapsApiKey,
      },
      headers: this.placesDefaultHeader,
    });

    // Setup error handler for all axios instances
    const errorHandler = (error: any) => {
      // You can customize this error handler as needed
      // For now, just log and rethrow
      console.error(
        "GoogleMapsService Axios Error:",
        error?.response?.data || error.message || error,
      );
      return Promise.reject(error);
    };

    this.gMapsApi.interceptors.response.use(
      (response) => response,
      errorHandler,
    );
    this.placesApi.interceptors.response.use(
      (response) => response,
      errorHandler,
    );
    this.placesV1Api.interceptors.response.use(
      (response) => response,
      errorHandler,
    );
    this.routesApi.interceptors.response.use(
      (response) => response,
      errorHandler,
    );
  }

  async autocomplete(query: string) {
    return this.placesV1Api.post<AutocompleteResponse>(
      this.endpoint.places.autocomplete,
      {
        input: query,
        includedRegionCodes: ["NG"],
      },
      {
        headers: {
          "X-Goog-FieldMask":
            "suggestions.placePrediction.placeId,suggestions.placePrediction.structuredFormat.mainText.text,suggestions.placePrediction.structuredFormat.secondaryText.text",
        },
      },
    );
  }

  async placeDetails(placeId: string) {
    return this.placesV1Api.get<PlaceDetailsResponse>(
      replaceDynamicUrl(this.endpoint.places.details, { placeId }),
      {
        headers: {
          "X-Goog-FieldMask": "formattedAddress,addressComponents,location",
        },
      },
    );
  }

  async geocode(params: GeocodeRequestDto) {
    return this.gMapsApi.get<GeocodeResponse>(this.endpoint.geocoding.geocode, {
      params,
    });
  }

  // Distance matrix computation using the Google Routes API computeRouteMatrix endpoint
  async computeRouteMatrix(params: DistanceMatrixRequestDto) {
    return this.routesApi.post(this.endpoint.routes.getRouteMatrix, params, {
      headers: {
        "X-Goog-FieldMask": "localizedValues,distanceMeters,condition",
      },
    });
  }
}

const GoogleMapsService = new GoogleMapsServiceImpl();
export default GoogleMapsService;
