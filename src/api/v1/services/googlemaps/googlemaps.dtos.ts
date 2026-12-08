// DTO for Google Maps Geocode API request parameters
export interface GeocodeRequestDto {
  address?: string; // e.g., "1 Lekki, Lagos, Lagos, Nigeria"
  bounds?: string; // e.g., "southwest_lng,southwest_lat|northeast_lng,northeast_lat"
  components?: string; // e.g., "country:NG|postal_code:102214"
  latlng?: string; // e.g., "6.5655355,3.2989012"
  location_type?: string; // e.g., "ROOFTOP|RANGE_INTERPOLATED"
  place_id?: string; // e.g., "ChIJd8BlQ2BZwokRAFUEcm_qrcA"
  result_type?: string; // e.g., "street_address|route"
  language?: string; // e.g., "en"
  region?: string; // e.g., "ng"
}

export interface DistanceMatrixWaypointDto {
  waypoint: {
    location: {
      latLng: {
        latitude: number | string;
        longitude: number | string;
      };
    };
  };
  routeModifiers?: RouteModifiersDto;
}

export interface RouteModifiersDto {
  avoidTolls?: boolean;
  avoidHighways?: boolean;
  avoidFerries?: boolean;
  avoidIndoor?: boolean;
}

export type TravelMode =
  | "DRIVE"
  | "BICYCLE"
  | "WALK"
  | "TWO_WHEELER"
  | "TRANSIT";
export type RoutingPreference =
  | "TRAFFIC_AWARE"
  | "TRAFFIC_UNAWARE"
  | "TRAFFIC_AWARE_OPTIMAL";
export type Units = "IMPERIAL" | "METRIC";
export type ExtraComputation =
  | "TOLLS"
  | "FUEL_CONSUMPTION"
  | "TRAFFIC_ON_POLYLINE"
  | "CONFIDENCE_INTERVAL"
  | "DISTANCE_IN_MILES";
export type TrafficModel = "BEST_GUESS" | "OPTIMISTIC" | "PESSIMISTIC";

export interface TransitPreferencesDto {
  allowedTravelModes?: Array<
    | "TRANSIT_TRAVEL_MODE_UNSPECIFIED"
    | "BUS"
    | "SUBWAY"
    | "TRAIN"
    | "LIGHT_RAIL"
    | "RAIL"
  >;
  routingPreference?:
    | "ROUTING_PREFERENCE_UNSPECIFIED"
    | "LESS_WALKING"
    | "FEWER_TRANSFERS";
}

// Added "intermediates" field for via/waypoints support
export interface DistanceMatrixRequestDto {
  origins: DistanceMatrixWaypointDto[];
  destinations: DistanceMatrixWaypointDto[];
  intermediates?: DistanceMatrixWaypointDto[]; // Optional waypoints between origins and destinations
  travelMode?: TravelMode;
  routingPreference?: RoutingPreference;
  departureTime?: string; // RFC3339 or "now"
  arrivalTime?: string; // RFC3339
  languageCode?: string;
  regionCode?: string;
  units?: Units;
  extraComputations?: ExtraComputation[];
  trafficModel?: TrafficModel;
  transitPreferences?: TransitPreferencesDto;
}
