namespace BookingApp.Models;

/// <summary>
/// The state of a player's place in a booking session.
/// Stored in the database as text (e.g. "Pending") so rows stay readable.
/// </summary>
public enum BookingParticipantStatus
{
    // Invited by the host, has not replied yet. Does not occupy a slot.
    Pending,

    // In the session. Occupies a slot. The host is always Accepted.
    Accepted,

    // The invited player said no.
    Declined,

    // The player had accepted, then left the session.
    Withdrawn,

    // The host cancelled the invitation or removed the player.
    Revoked,

    // The whole booking was cancelled (by the host or a venue closure).
    Cancelled
}
