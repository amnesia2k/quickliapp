export interface ILocation {
  lat: number;
  lng: number;
  address: string;
  city: string;
  state?: string;
  country: string;
  placeId?: string;
}

export interface IGeoLocation {
  type: ["Point"];
  coordinates: number[];
}
