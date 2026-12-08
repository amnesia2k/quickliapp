// --- Custom Types for MapsService ---

import { ILocation } from "../../utils/types/location.type";

export interface MapsAutocompleteSuggestion {
  placeId: string;
  mainText: string;
  secondaryText: string;
}

export interface MapsAddressComponent {
  longText: string;
  shortText: string;
  types: string[];
  languageCode: string;
}

export interface MapsPlaceDetails extends ILocation {
  addressComponents: MapsAddressComponent[];
  raw: any;
}

export interface MapsGeocodeResult extends ILocation {
  addressComponents: MapsAddressComponent[];
  raw: any;
}
