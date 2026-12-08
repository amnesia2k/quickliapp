/* eslint-disable no-console */
import axios from "axios";

const getStateFromCoordinates = async (
  lat: number,
  lng: number,
): Promise<string | null> => {
  const url = `https://nominatim.openstreetmap.org/reverse?format=json&lat=${lat}&lon=${lng}`;

  try {
    const response = await axios.get(url);

    const { address } = response.data;
    if (address?.state) {
      return address.state.toLowerCase();
    }
    console.warn("State not found in address:", address);
    return null;
  } catch (error) {
    console.error("Error while fetching geolocation data:", error);
    return null;
  }
};

export default getStateFromCoordinates;
