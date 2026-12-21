namespace BookingApp.DTOs.Booking;

public class BookingSummaryDto
{
    public int Id { get; set; }

    public string VenueName { get; set; } = string.Empty;

    // The booking's court(s), e.g. "Court 1" or "Court 1, Court 2".
    public string CourtName { get; set; } = string.Empty;

    // Earliest slot start and latest slot end.
    public DateTime StartTime { get; set; }

    public DateTime EndTime { get; set; }

    public string Status { get; set; } = string.Empty;

    // Every court/time slot in the booking (1 to 3), in time order.
    public List<BookingSlotDto> Slots { get; set; } = new();


    // ----- Multiplayer session details -----

    // True when the current user created (hosts) this booking;
    // false when they joined it as a guest.
    public bool IsHost { get; set; }

    public string HostName { get; set; } = string.Empty;

    public int AcceptedCount { get; set; }

    public int MaxPlayers { get; set; }
}