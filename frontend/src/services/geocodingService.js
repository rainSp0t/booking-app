import apiClient from "../api/apiClient";

/*
 * Address search for venue owners.
 *
 * This calls our own backend, which forwards the search to the geocoding
 * provider (currently OpenStreetMap's Nominatim). Going through the
 * backend lets it enforce the provider's 1-request-per-second limit for
 * the whole app, identify the app correctly and cache results. Swapping
 * provider later only needs a backend change.
 *
 * Resolves with [{ displayName, latitude, longitude }, ...] (may be empty).
 */
export async function searchAddress(query) {
    const response = await apiClient.get("/geocoding/search", {
        params: { query }
    });

    return response.data;
}
