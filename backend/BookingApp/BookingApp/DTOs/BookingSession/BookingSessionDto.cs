namespace BookingApp.DTOs.BookingSession;

public class BookingSessionDto
{
    public int BookingId { get; set; }

    public int VenueId { get; set; }

    public string VenueName { get; set; } = string.Empty;

    public string CourtName { get; set; } = string.Empty;

    public DateTime StartTime { get; set; }

    public DateTime EndTime { get; set; }

    // Booking status: "Confirmed" or "Cancelled".
    public string Status { get; set; } = string.Empty;

    public int MaxPlayers { get; set; }

    public int AcceptedCount { get; set; }

    public int PendingCount { get; set; }

    public int MaxPendingInvites { get; set; }

    public bool IsFull => AcceptedCount >= MaxPlayers;

    // True when the person viewing the session is its host.
    public bool IsHost { get; set; }

    // The viewer's own participant row (e.g. so an invited player can
    // accept or decline from the session page). Null if they have none.
    public int? MyParticipantId { get; set; }

    public string? MyStatus { get; set; }

    public List<BookingParticipantDto> Participants { get; set; } = new();
}
