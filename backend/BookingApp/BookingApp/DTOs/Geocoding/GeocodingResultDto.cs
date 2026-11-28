namespace BookingApp.DTOs.Geocoding;

/// <summary>
/// One possible match for an address search.
/// Provider-neutral, so the geocoding service can be swapped later
/// without changing the API or the frontend.
/// </summary>
public class GeocodingResultDto
{
    // A readable description, e.g. "Sky Tower, Victoria Street, Auckland".
    public string DisplayName { get; set; } = string.Empty;

    public decimal Latitude { get; set; }

    public decimal Longitude { get; set; }
}
