namespace BookingApp.DTOs.Booking;

public class BookingSummaryDto
{
    public int Id { get; set; }

    public string VenueName { get; set; } = string.Empty;

    public string CourtName { get; set; } = string.Empty;

    public DateTime StartTime { get; set; }

    public DateTime EndTime { get; set; }

    public string Status { get; set; } = string.Empty;


    // ----- Multiplayer session details -----

    // True when the current user created (hosts) this booking;
    // false when they joined it as a guest.
    public bool IsHost { get; set; }

    public string HostName { get; set; } = string.Empty;

    public int AcceptedCount { get; set; }

    public int MaxPlayers { get; set; }
}