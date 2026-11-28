namespace BookingApp.DTOs.Venue;

public class UpdateVenueLocationDto
{
    public decimal? Latitude { get; set; }

    public decimal? Longitude { get; set; }

    // Optional. The address shown on venue cards. When supplied, it
    // replaces the venue's address so the text matches the new pin.
    public string? Address { get; set; }
}
