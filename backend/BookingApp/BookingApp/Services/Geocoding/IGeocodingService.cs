using BookingApp.DTOs.Geocoding;

namespace BookingApp.Services.Geocoding;

/// <summary>
/// Turns a typed address into possible map coordinates.
///
/// The rest of the app only knows about this interface. Today it is
/// implemented with OpenStreetMap's Nominatim service; to switch provider
/// later, write another class implementing this interface and change the
/// one registration line in Program.cs.
/// </summary>
public interface IGeocodingService
{
    Task<ServiceResult<List<GeocodingResultDto>>> SearchAsync(
        string query,
        CancellationToken cancellationToken);
}
