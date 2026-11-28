namespace BookingApp.DTOs.Venue;

public class VenueSummaryDto
{
    public int Id { get; set; }

    public string Name { get; set; } = string.Empty;

    public string Description { get; set; } = string.Empty;

    public string Address { get; set; } = string.Empty;

    public int BookingDurationMinutes { get; set; }

    // Venue (business) location. Null when the owner hasn't set it.
    public decimal? Latitude { get; set; }

    public decimal? Longitude { get; set; }
}