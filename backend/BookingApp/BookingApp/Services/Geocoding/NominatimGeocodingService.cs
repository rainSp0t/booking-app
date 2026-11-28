using BookingApp.DTOs.Geocoding;
using Microsoft.Extensions.Caching.Memory;
using System.Globalization;
using System.Net.Http.Json;
using System.Text.Json.Serialization;

namespace BookingApp.Services.Geocoding;

/// <summary>
/// Address search using OpenStreetMap's public Nominatim service.
///
/// Follows the Nominatim usage policy
/// (https://operations.osmfoundation.org/policies/nominatim/):
///  - at most 1 request per second for the whole app (NominatimRateLimiter);
///  - identifies the app with its own User-Agent (set in Program.cs);
///  - caches results so repeated searches don't hit the service again;
///  - only searches when an owner explicitly asks (no autocomplete).
/// </summary>
public class NominatimGeocodingService : IGeocodingService
{
    public const int MinimumQueryLength = 3;
    public const int MaximumQueryLength = 200;

    // How many possible matches to show the owner.
    private const int ResultLimit = 5;

    private static readonly TimeSpan CacheDuration = TimeSpan.FromHours(24);
    private static readonly TimeSpan EmptyResultCacheDuration = TimeSpan.FromHours(1);

    private readonly HttpClient _httpClient;
    private readonly NominatimRateLimiter _rateLimiter;
    private readonly IMemoryCache _cache;
    private readonly ILogger<NominatimGeocodingService> _logger;

    public NominatimGeocodingService(
        HttpClient httpClient,
        NominatimRateLimiter rateLimiter,
        IMemoryCache cache,
        ILogger<NominatimGeocodingService> logger)
    {
        _httpClient = httpClient;
        _rateLimiter = rateLimiter;
        _cache = cache;
        _logger = logger;
    }


    public async Task<ServiceResult<List<GeocodingResultDto>>> SearchAsync(
        string query,
        CancellationToken cancellationToken)
    {
        var trimmedQuery = query?.Trim() ?? string.Empty;

        if (trimmedQuery.Length < MinimumQueryLength)
        {
            return ServiceError.Validation(
                $"Please enter at least {MinimumQueryLength} characters.");
        }

        if (trimmedQuery.Length > MaximumQueryLength)
        {
            return ServiceError.Validation(
                $"Addresses can be at most {MaximumQueryLength} characters.");
        }

        // Same search again (any capitalisation)? Answer from memory.
        var cacheKey = "nominatim-search:" + trimmedQuery.ToLowerInvariant();

        if (_cache.TryGetValue(cacheKey, out List<GeocodingResultDto>? cached) &&
            cached != null)
        {
            return cached;
        }

        List<NominatimPlace>? places;

        try
        {
            var url =
                "search?format=jsonv2" +
                $"&limit={ResultLimit}" +
                $"&q={Uri.EscapeDataString(trimmedQuery)}";

            places = await _rateLimiter.RunAsync(
                async () =>
                {
                    using var response = await _httpClient.GetAsync(
                        url,
                        cancellationToken);

                    response.EnsureSuccessStatusCode();

                    return await response.Content
                        .ReadFromJsonAsync<List<NominatimPlace>>(
                            cancellationToken: cancellationToken);
                },
                cancellationToken);
        }
        catch (Exception ex) when (
            ex is HttpRequestException ||
            ex is TaskCanceledException ||
            ex is System.Text.Json.JsonException)
        {
            // Covers: no internet, Nominatim down or rate-limiting us (429),
            // timeouts and unexpected responses.
            _logger.LogWarning(
                "Address search failed: {ErrorType}: {Message}",
                ex.GetType().Name,
                ex.Message);

            return ServiceError.Unavailable(
                "Address search is unavailable right now. Please try again " +
                "in a moment, or place the pin on the map yourself.");
        }

        var results = (places ?? new List<NominatimPlace>())
            .Select(ToResult)
            .Where(result => result != null)
            .Select(result => result!)
            .ToList();

        _cache.Set(
            cacheKey,
            results,
            results.Count > 0 ? CacheDuration : EmptyResultCacheDuration);

        return results;
    }


    private static GeocodingResultDto? ToResult(NominatimPlace place)
    {
        // Nominatim returns coordinates as text, e.g. "-36.8484597".
        if (!decimal.TryParse(place.Lat, NumberStyles.Float,
                CultureInfo.InvariantCulture, out var latitude) ||
            !decimal.TryParse(place.Lon, NumberStyles.Float,
                CultureInfo.InvariantCulture, out var longitude))
        {
            return null;
        }

        if (GeoCoordinates.Validate(latitude, longitude) != null)
        {
            return null;
        }

        return new GeocodingResultDto
        {
            DisplayName = place.DisplayName ?? string.Empty,
            Latitude = Math.Round(latitude, 6),
            Longitude = Math.Round(longitude, 6)
        };
    }


    // The parts of Nominatim's JSON response we use.
    private sealed class NominatimPlace
    {
        [JsonPropertyName("display_name")]
        public string? DisplayName { get; set; }

        [JsonPropertyName("lat")]
        public string? Lat { get; set; }

        [JsonPropertyName("lon")]
        public string? Lon { get; set; }
    }
}
