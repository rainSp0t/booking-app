import apiClient from "../api/apiClient";

/*
 * Books 1 to 3 slots as one shared session.
 * slots: [{ courtId, startTime, endTime }, ...] on the same day.
 */
export async function createBooking(slots) {
    const response = await apiClient.post("/bookings", {
        slots: slots.map(({ courtId, startTime, endTime }) => ({
            courtId,
            startTime,
            endTime
        }))
    });

    return response.data;
}

export async function getMyBookings() {
    const response = await apiClient.get("/bookings/my-bookings");

    return response.data;
}

export async function cancelBooking(bookingId) {
    const response = await apiClient.patch(
        `/bookings/${bookingId}/cancel`
    );

    return response.data;
}

export async function getVenueBookings(venueId) {
    const response = await apiClient.get(
        `/bookings/venue/${venueId}`
    );

    return response.data;
}

// Venue owner: cancel one booking at their venue (and its whole session).
export async function cancelBookingByVenue(bookingId) {
    const response = await apiClient.patch(
        `/bookings/${bookingId}/cancel-by-venue`
    );

    return response.data;
}