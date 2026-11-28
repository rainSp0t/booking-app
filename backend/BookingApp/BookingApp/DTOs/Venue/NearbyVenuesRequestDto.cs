namespace BookingApp.DTOs.Venue;

/// <summary>
/// The player's current position, sent in the request body (not the URL)
/// so it doesn't end up in server or proxy logs. Never stored.
/// </summary>
public class NearbyVenuesRequestDto
{
    public decimal? Latitude { get; set; }

    public decimal? Longitude { get; set; }

    // Optional. Defaults and limits are in VenueDiscoveryService.
    public double? RadiusKm { get; set; }

    public int? Limit { get; set; }
}
