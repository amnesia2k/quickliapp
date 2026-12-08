import { GeocodeRequestDto } from "../googlemaps/googlemaps.dtos";
import {
  MapsAutocompleteSuggestion,
  MapsGeocodeResult,
  MapsPlaceDetails,
} from "./maps.types";

interface IMapsService {
  autocomplete(query: string): Promise<MapsAutocompleteSuggestion[]>;
  placeDetails(placeId: string): Promise<MapsPlaceDetails | null>;
  geocode(params: GeocodeRequestDto): Promise<MapsGeocodeResult | null>;
}

export default IMapsService;
