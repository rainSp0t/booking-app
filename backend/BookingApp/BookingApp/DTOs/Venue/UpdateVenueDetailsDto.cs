namespace BookingApp.DTOs.Venue;

/// <summary>
/// The venue details an owner can edit. The address is edited on the
/// venue location page instead, so it always matches the map pin.
/// </summary>
public class UpdateVenueDetailsDto
{
    public string? Name { get; set; }

    public string? Description { get; set; }

    public string? ContactNumber { get; set; }

    public int BookingDurationMinutes { get; set; }
}
