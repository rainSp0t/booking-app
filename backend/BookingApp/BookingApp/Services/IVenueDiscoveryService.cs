using BookingApp.DTOs.Venue;

namespace BookingApp.Services;

/// <summary>
/// Finds registered venues near a player's location.
/// </summary>
public interface IVenueDiscoveryService
{
    /// <summary>
    /// Returns venues within the search radius, nearest first, each with
    /// its distance in kilometres. The player's coordinates are used only
    /// for this calculation: they are never stored or logged.
    /// </summary>
    Task<ServiceResult<List<NearbyVenueDto>>> FindNearbyAsync(
        NearbyVenuesRequestDto request);
}
