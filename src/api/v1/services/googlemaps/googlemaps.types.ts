// google maps places api
export interface AutocompleteResponse {
  suggestions: Suggestion[];
}

export interface Suggestion {
  placePrediction: PlacePrediction;
}

export interface PlacePrediction {
  placeId: string;
  structuredFormat: StructuredFormat;
}

export interface StructuredFormat {
  mainText: Text;
  secondaryText: Text;
}

export interface Text {
  text: string;
}

// google maps places api
export interface PlaceDetailsResponse {
  formattedAddress: string;
  addressComponents: AddressComponent[];
  location: Location;
}

export interface AddressComponent {
  longText: string;
  shortText: string;
  types: string[];
  languageCode: string;
}

export interface Location {
  latitude: number;
  longitude: number;
}

// google maps geocoding api
export interface GeocodeResponse {
  results: Result[];
  status: string;
}

export interface Result {
  address_components: AddressComponent[];
  formatted_address: string;
  geometry: Geometry;
  navigation_points: NavigationPoint[];
  place_id: string;
  types: string[];
}

export interface AddressComponent {
  long_name: string;
  short_name: string;
  types: string[];
}

export interface Geometry {
  location: NortheastClass;
  location_type: string;
  viewport: Viewport;
}

export interface NortheastClass {
  lat: number;
  lng: number;
}

export interface Viewport {
  northeast: NortheastClass;
  southwest: NortheastClass;
}

export interface NavigationPoint {
  location: NavigationPointLocation;
}

export interface NavigationPointLocation {
  latitude: number;
  longitude: number;
}

export type DistanceMatrixResponse = Array<DistanceMatrixElement>;

export interface DistanceMatrixElement {
  distanceMeters: number;
  condition: string; // e.g. "ROUTE_EXISTS"
  localizedValues: {
    distance: {
      text: string; // e.g. "2.6 km"
    };
    duration: {
      text: string; // e.g. "35 mins"
    };
    staticDuration: {
      text: string; // e.g. "35 mins"
    };
  };
}
