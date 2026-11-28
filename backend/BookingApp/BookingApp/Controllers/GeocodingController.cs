using BookingApp.Services;
using BookingApp.Services.Geocoding;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace BookingApp.Controllers;

/// <summary>
/// Address search for venue owners setting their venue's location.
///
/// The browser calls this endpoint instead of the geocoding service
/// directly, so the backend can enforce the service's rate limit for the
/// whole app, identify the app correctly and cache results.
/// Owner-only, which also keeps random visitors from using up the
/// shared request allowance.
/// </summary>
[ApiController]
[Route("api/geocoding")]
[Authorize(Roles = "VenueOwner")]
public class GeocodingController : ControllerBase
{
    private readonly IGeocodingService _geocodingService;

    public GeocodingController(IGeocodingService geocodingService)
    {
        _geocodingService = geocodingService;
    }


    // GET /api/geocoding/search?query=123 Example Street, Auckland
    [HttpGet("search")]
    public async Task<IActionResult> Search([FromQuery] string? query)
    {
        var result = await _geocodingService.SearchAsync(
            query ?? string.Empty,
            HttpContext.RequestAborted);

        if (result.Succeeded)
        {
            return Ok(result.Value);
        }

        return result.Error!.Type == ServiceErrorType.Unavailable
            ? StatusCode(StatusCodes.Status503ServiceUnavailable, result.Error.Message)
            : BadRequest(result.Error.Message);
    }
}
