import apiClient from "../api/apiClient";

export async function getVenues() {
    const response = await apiClient.get("/venues");

    return response.data;
}

export async function getVenueById(id) {
    const response = await apiClient.get(`/venues/${id}`);

    return response.data;
}

export async function getCourtAvailability(courtId, date) {
    const response = await apiClient.get(
        `/courts/${courtId}/availability`,
        {
            params: {
                date
            }
        }
    );

    return response.data;
}

export async function getMyVenues() {
    const response = await apiClient.get("/venues/my-venues");

    return response.data;
}

/*
 * Venues near the player, nearest first, each with distanceKm.
 * The coordinates are sent in the request body (not the URL) and the
 * backend never stores them.
 */
export async function getNearbyVenues(latitude, longitude, radiusKm) {
    const response = await apiClient.post("/venues/nearby", {
        latitude,
        longitude,
        radiusKm
    });

    return response.data;
}

// Owner only: set or update a venue's coordinates. If an address is given
// it also replaces the address shown on venue cards.
export async function updateVenueLocation(
    venueId,
    latitude,
    longitude,
    address
) {
    const response = await apiClient.put(
        `/venues/${venueId}/location`,
        {
            latitude,
            longitude,
            address
        }
    );

    return response.data;
}

// Owner only: rename a venue.
export async function updateVenueName(venueId, name) {
    const response = await apiClient.put(
        `/venues/${venueId}/name`,
        { name }
    );

    return response.data;
}

export async function createVenue(venueData) {
    const response = await apiClient.post("/venues", venueData);

    return response.data;
}

// Owner only: edit name, description, contact number and slot length.
export async function updateVenueDetails(venueId, details) {
    const response = await apiClient.put(
        `/venues/${venueId}/details`,
        details
    );

    return response.data;
}

export async function createCourt(courtData) {
    const response = await apiClient.post("/courts", courtData);

    return response.data;
}

// Owner only: rename a court or change its description.
export async function updateCourt(courtId, name, description) {
    const response = await apiClient.put(`/courts/${courtId}`, {
        name,
        description
    });

    return response.data;
}

/*
 * Owner only: activate or deactivate a court. Deactivating a court with
 * upcoming bookings fails with 409 (and affectedBookingCount) unless
 * cancelAffectedBookings is true.
 */
export async function updateCourtStatus(
    courtId,
    isActive,
    cancelAffectedBookings = false
) {
    const response = await apiClient.patch(`/courts/${courtId}/status`, {
        isActive,
        cancelAffectedBookings
    });

    return response.data;
}

// Owner only: delete a court that has never been booked.
export async function deleteCourt(courtId) {
    const response = await apiClient.delete(`/courts/${courtId}`);

    return response.data;
}



export async function createOpeningHours(openingHoursData) {
    const response = await apiClient.post(
        "/OpeningHours",
        openingHoursData
    );

    return response.data;
}

export async function getOpeningHours(venueId) {
    const response = await apiClient.get(
        `/OpeningHours/venue/${venueId}`
    );

    return response.data;
}

export async function updateOpeningHours(id, openingHoursData) {
    const response = await apiClient.put(
        `/OpeningHours/${id}`,
        openingHoursData
    );

    return response.data;
}

export async function deleteOpeningHours(id) {
    const response = await apiClient.delete(
        `/OpeningHours/${id}`
    );

    return response.data;
}


export async function getVenueClosures(venueId) {
    const response = await apiClient.get(
        `/VenueClosures/venue/${venueId}`
    );

    return response.data;
}

export async function getPublicVenueClosures(venueId) {
    const response = await apiClient.get(
        `/VenueClosures/public/venue/${venueId}`
    );

    return response.data;
}

export async function createVenueClosure(closureData) {
    const response = await apiClient.post(
        "/VenueClosures",
        closureData
    );

    return response.data;
}

export async function deleteVenueClosure(id) {
    const response = await apiClient.delete(
        `/VenueClosures/${id}`
    );

    return response.data;
}

