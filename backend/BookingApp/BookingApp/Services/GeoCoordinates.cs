namespace BookingApp.Services;

/// <summary>
/// Small helpers for latitude/longitude values: validation and the
/// Haversine distance formula. No external services are involved.
/// </summary>
public static class GeoCoordinates
{
    // Mean radius of the Earth in kilometres.
    public const double EarthRadiusKm = 6371.0;

    // Roughly how many kilometres one degree of latitude covers.
    public const double KmPerDegreeLatitude = 111.32;


    /// <summary>
    /// Returns an error message if the coordinates are invalid,
    /// or null if they are fine.
    /// </summary>
    public static string? Validate(decimal? latitude, decimal? longitude)
    {
        if (latitude == null || longitude == null)
        {
            return "Both latitude and longitude are required.";
        }

        if (latitude < -90 || latitude > 90)
        {
            return "Latitude must be between -90 and 90.";
        }

        if (longitude < -180 || longitude > 180)
        {
            return "Longitude must be between -180 and 180.";
        }

        return null;
    }


    /// <summary>
    /// Great-circle distance between two points in kilometres, using the
    /// Haversine formula. Treats the Earth as a sphere, which is accurate
    /// to within about 0.5% - more than enough for "2.4 km away".
    /// </summary>
    public static double HaversineKm(
        double latitude1,
        double longitude1,
        double latitude2,
        double longitude2)
    {
        var deltaLatitude = DegreesToRadians(latitude2 - latitude1);
        var deltaLongitude = DegreesToRadians(longitude2 - longitude1);

        var a =
            Math.Sin(deltaLatitude / 2) * Math.Sin(deltaLatitude / 2) +
            Math.Cos(DegreesToRadians(latitude1)) *
            Math.Cos(DegreesToRadians(latitude2)) *
            Math.Sin(deltaLongitude / 2) * Math.Sin(deltaLongitude / 2);

        var c = 2 * Math.Atan2(Math.Sqrt(a), Math.Sqrt(1 - a));

        return EarthRadiusKm * c;
    }


    private static double DegreesToRadians(double degrees) =>
        degrees * Math.PI / 180.0;
}
