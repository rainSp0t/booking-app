namespace BookingApp.Services.Geocoding;

/// <summary>
/// Settings read from appsettings.json ("Geocoding:Nominatim").
/// </summary>
public class NominatimOptions
{
    public const string SectionName = "Geocoding:Nominatim";

    public string BaseUrl { get; set; } = "https://nominatim.openstreetmap.org/";

    // Nominatim's usage policy requires a User-Agent that identifies the
    // application (generic library defaults are not allowed). Adding a
    // contact URL or email here is recommended before going to production,
    // e.g. "BookingApp/1.0 (+https://your-site.example; you@example.com)".
    public string UserAgent { get; set; } = "BookingApp/1.0 (venue address search)";
}
