using BookingApp.Data;
using BookingApp.DTOs.Venue;
using Microsoft.EntityFrameworkCore;

namespace BookingApp.Services;

public class VenueDiscoveryService : IVenueDiscoveryService
{
    // Search limits, kept in one place so they are easy to change.
    public const double DefaultRadiusKm = 50;
    public const double MaxRadiusKm = 200;
    public const int DefaultLimit = 20;
    public const int MaxLimit = 50;


    private readonly ApplicationDbContext _context;

    public VenueDiscoveryService(ApplicationDbContext context)
    {
        _context = context;
    }


    public async Task<ServiceResult<List<NearbyVenueDto>>> FindNearbyAsync(
        NearbyVenuesRequestDto request)
    {
        // ----- 1. Validate the input -----

        var coordinateError = GeoCoordinates.Validate(
            request.Latitude,
            request.Longitude);

        if (coordinateError != null)
        {
            return ServiceError.Validation(coordinateError);
        }

        var radiusKm = request.RadiusKm ?? DefaultRadiusKm;

        if (radiusKm <= 0 || radiusKm > MaxRadiusKm)
        {
            return ServiceError.Validation(
                $"Search radius must be greater than 0 and at most {MaxRadiusKm} km.");
        }

        var limit = request.Limit ?? DefaultLimit;

        if (limit < 1 || limit > MaxLimit)
        {
            return ServiceError.Validation(
                $"Limit must be between 1 and {MaxLimit}.");
        }

        var playerLatitude = (double)request.Latitude!.Value;
        var playerLongitude = (double)request.Longitude!.Value;


        // ----- 2. Bounding box: a cheap database pre-filter -----
        //
        // Instead of calculating the distance to every venue, first ask
        // the database only for venues inside a rough square around the
        // player. One degree of latitude is ~111 km everywhere; one degree
        // of longitude shrinks towards the poles, so it is scaled by
        // cos(latitude).

        var latitudeDelta = radiusKm / GeoCoordinates.KmPerDegreeLatitude;

        var minLatitude = (decimal)Math.Max(-90, playerLatitude - latitudeDelta);
        var maxLatitude = (decimal)Math.Min(90, playerLatitude + latitudeDelta);

        // Venues without coordinates are excluded here.
        var query = _context.Venues
            .AsNoTracking()
            .Where(v =>
                v.Latitude != null &&
                v.Longitude != null &&
                v.Latitude >= minLatitude &&
                v.Latitude <= maxLatitude);

        var cosLatitude = Math.Cos(playerLatitude * Math.PI / 180.0);

        // Near the poles, or when the box would cross the 180° line
        // (the Pacific date line), the longitude filter is skipped. The
        // exact Haversine check below still gives correct results.
        if (cosLatitude > 0.01)
        {
            var longitudeDelta =
                radiusKm / (GeoCoordinates.KmPerDegreeLatitude * cosLatitude);

            var minLongitude = playerLongitude - longitudeDelta;
            var maxLongitude = playerLongitude + longitudeDelta;

            if (minLongitude >= -180 && maxLongitude <= 180)
            {
                var minLongitudeDecimal = (decimal)minLongitude;
                var maxLongitudeDecimal = (decimal)maxLongitude;

                query = query.Where(v =>
                    v.Longitude >= minLongitudeDecimal &&
                    v.Longitude <= maxLongitudeDecimal);
            }
        }

        var candidates = await query
            .Select(v => new VenueSummaryDto
            {
                Id = v.Id,
                Name = v.Name,
                Description = v.Description,
                Address = v.Address,
                BookingDurationMinutes = v.BookingDurationMinutes,
                Latitude = v.Latitude,
                Longitude = v.Longitude
            })
            .ToListAsync();


        // ----- 3. Exact distance, filter, sort and limit -----

        var nearbyVenues = candidates
            .Select(venue => new
            {
                Venue = venue,
                DistanceKm = GeoCoordinates.HaversineKm(
                    playerLatitude,
                    playerLongitude,
                    (double)venue.Latitude!.Value,
                    (double)venue.Longitude!.Value)
            })
            // The square's corners are further away than the radius,
            // so drop anything outside the actual circle.
            .Where(x => x.DistanceKm <= radiusKm)
            .OrderBy(x => x.DistanceKm)
            .ThenBy(x => x.Venue.Name)
            .Take(limit)
            .Select(x => new NearbyVenueDto
            {
                Id = x.Venue.Id,
                Name = x.Venue.Name,
                Description = x.Venue.Description,
                Address = x.Venue.Address,
                BookingDurationMinutes = x.Venue.BookingDurationMinutes,
                Latitude = x.Venue.Latitude,
                Longitude = x.Venue.Longitude,
                DistanceKm = Math.Round(x.DistanceKm, 1)
            })
            .ToList();

        return nearbyVenues;
    }
}
