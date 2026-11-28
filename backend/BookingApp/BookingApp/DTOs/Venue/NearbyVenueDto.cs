namespace BookingApp.DTOs.Venue;

/// <summary>
/// A venue summary plus its distance from the player.
/// Reuses every field of VenueSummaryDto so the frontend can show it
/// with the existing venue card.
/// </summary>
public class NearbyVenueDto : VenueSummaryDto
{
    // Rounded to one decimal place, e.g. 2.4.
    public double DistanceKm { get; set; }
}
