using BookingApp.DTOs.Booking;

namespace BookingApp.DTOs.BookingSession;

/// <summary>
/// A pending invitation, as seen by the invited player.
/// Id is the participant row id used to accept or decline.
/// </summary>
public class InvitationDto
{
    public int Id { get; set; }

    public int BookingId { get; set; }

    public string VenueName { get; set; } = string.Empty;

    // The booking's court(s), e.g. "Court 1" or "Court 1, Court 2".
    public string CourtName { get; set; } = string.Empty;

    // Every court/time slot in the booking (1 to 3), in time order.
    // StartTime / EndTime below are the earliest start and latest end.
    public List<BookingSlotDto> Slots { get; set; } = new();

    public DateTime StartTime { get; set; }

    public DateTime EndTime { get; set; }

    public string HostName { get; set; } = string.Empty;

    public int AcceptedCount { get; set; }

    public int MaxPlayers { get; set; }

    // When full, the invitation stays Pending; it can be accepted
    // again if a player leaves and frees a slot.
    public bool IsFull => AcceptedCount >= MaxPlayers;

    public DateTime InvitedAt { get; set; }
}
