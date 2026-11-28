import apiClient from "../api/apiClient";

// ----- Session (host, joined and invited players) -----

export async function getBookingSession(bookingId) {
    const response = await apiClient.get(
        `/bookings/${bookingId}/session`
    );

    return response.data;
}

// ----- Host actions -----

export async function invitePlayer(bookingId, email) {
    const response = await apiClient.post(
        `/bookings/${bookingId}/invitations`,
        { email }
    );

    return response.data;
}

// Cancels a pending invitation or removes a joined player.
export async function removeParticipant(bookingId, participantId) {
    const response = await apiClient.delete(
        `/bookings/${bookingId}/participants/${participantId}`
    );

    return response.data;
}

// ----- Joined player actions -----

export async function leaveBooking(bookingId) {
    const response = await apiClient.post(
        `/bookings/${bookingId}/leave`
    );

    return response.data;
}

// ----- Invited player actions -----

export async function getMyInvitations() {
    const response = await apiClient.get("/invitations");

    return response.data;
}

export async function acceptInvitation(invitationId) {
    const response = await apiClient.post(
        `/invitations/${invitationId}/accept`
    );

    return response.data;
}

export async function declineInvitation(invitationId) {
    const response = await apiClient.post(
        `/invitations/${invitationId}/decline`
    );

    return response.data;
}

// ----- Helpers -----

/*
 * The sidebar shows a pending-invitation count. Pages that accept or
 * decline invitations call notifyInvitationsChanged() so the sidebar
 * can refresh its count without a page reload.
 */
export const INVITATIONS_CHANGED_EVENT = "invitations-changed";

export function notifyInvitationsChanged() {
    window.dispatchEvent(new Event(INVITATIONS_CHANGED_EVENT));
}

/*
 * The invitation API returns errors as { message: "..." }, while some
 * older endpoints return a plain string. This reads either safely, so a
 * page never tries to display an object.
 */
export function getErrorMessage(error, fallback) {
    const data = error?.response?.data;

    if (typeof data === "string" && data.trim()) {
        return data;
    }

    if (data && typeof data.message === "string") {
        return data.message;
    }

    return fallback;
}
