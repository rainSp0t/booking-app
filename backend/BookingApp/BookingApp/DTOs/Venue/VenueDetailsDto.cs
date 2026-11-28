namespace BookingApp.DTOs.Venue;

public class VenueDetailsDto
{
    public int Id { get; set; }

    public string Name { get; set; } = string.Empty;

    public string Description { get; set; } = string.Empty;

    public string Address { get; set; } = string.Empty;

    public string ContactNumber { get; set; } = string.Empty;

    public int BookingDurationMinutes { get; set; }

    // Venue (business) location. Null when the owner hasn't set it.
    public decimal? Latitude { get; set; }

    public decimal? Longitude { get; set; }

    public List<CourtDto> Courts { get; set; } = new();

    public List<OpeningHoursDto> OpeningHours { get; set; } = new();
}