using BookingApp.Data;
using BookingApp.DTOs.Venue;
using BookingApp.Models;
using BookingApp.Services;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Microsoft.AspNetCore.Authorization;
using System.Security.Claims;

namespace BookingApp.Controllers;

[ApiController]
[Route("api/[controller]")]
[Authorize(Roles = "VenueOwner")]
public class VenuesController : ControllerBase
{
    private readonly ApplicationDbContext _context;
    private readonly IVenueDiscoveryService _venueDiscoveryService;


    public VenuesController(
        ApplicationDbContext context,
        IVenueDiscoveryService venueDiscoveryService)
    {
        _context = context;
        _venueDiscoveryService = venueDiscoveryService;
    }


    [HttpPost]
    public async Task<IActionResult> CreateVenue(CreateVenueDto dto)
    {
        var venue = new Venue
        {
            OwnerId = int.Parse(
                User.FindFirst(ClaimTypes.NameIdentifier)!.Value
            ),

            Name = dto.Name,
            Description = dto.Description,
            Address = dto.Address,
            ContactNumber = dto.ContactNumber,
           
            BookingDurationMinutes = dto.BookingDurationMinutes,
            CreatedAt = DateTime.UtcNow
        };


        _context.Venues.Add(venue);

        await _context.SaveChangesAsync();


        return Ok(new
        {
            venue.Id,
            venue.OwnerId,
            venue.Name,
            venue.Description,
            venue.Address,
            venue.ContactNumber,
            venue.BookingDurationMinutes,
            venue.CreatedAt
        });
    }

    [HttpGet("my-venues")]
    public async Task<IActionResult> GetMyVenues()
    {
        var userId = int.Parse(
            User.FindFirst(ClaimTypes.NameIdentifier)!.Value
        );

        var venues = await _context.Venues
            .Where(v => v.OwnerId == userId)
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

        return Ok(venues);
    }

    [AllowAnonymous]
    [HttpGet]
    public async Task<IActionResult> GetVenues()
    {
        var venues = await _context.Venues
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

        return Ok(venues);
    }

    [AllowAnonymous]
    [HttpGet("{id}")]
    public async Task<IActionResult> GetVenue(int id)
    {
        var venue = await _context.Venues
            .Include(v => v.Courts)
            .Include(v => v.OpeningHours)
            .FirstOrDefaultAsync(v => v.Id == id);

        if (venue == null)
        {
            return NotFound();
        }

        var dto = new VenueDetailsDto
        {
            Id = venue.Id,
            Name = venue.Name,
            Description = venue.Description,
            Address = venue.Address,
            ContactNumber = venue.ContactNumber,
            BookingDurationMinutes = venue.BookingDurationMinutes,
            Latitude = venue.Latitude,
            Longitude = venue.Longitude,

            Courts = venue.Courts
                .Select(c => new CourtDto
                {
                    Id = c.Id,
                    Name = c.Name,
                    Description = c.Description
                })
                .ToList(),

            OpeningHours = venue.OpeningHours
                .Select(o => new OpeningHoursDto
                {
                    DayOfWeek = o.DayOfWeek,
                    OpenTime = o.OpenTime,
                    CloseTime = o.CloseTime,
                    IsClosed = o.IsClosed
                })
                .ToList()
        };

        return Ok(dto);
    }


    // POST /api/venues/nearby   body: { "latitude": .., "longitude": .. }
    //
    // Public, like the other venue browsing endpoints. POST is used so the
    // player's coordinates travel in the request body rather than the URL,
    // keeping them out of server and proxy logs. They are not stored.
    [AllowAnonymous]
    [HttpPost("nearby")]
    public async Task<IActionResult> GetNearbyVenues(
        NearbyVenuesRequestDto dto)
    {
        var result = await _venueDiscoveryService.FindNearbyAsync(dto);

        if (!result.Succeeded)
        {
            return BadRequest(result.Error!.Message);
        }

        return Ok(result.Value);
    }


    // Longest venue name / address accepted when editing.
    private const int MaxNameLength = 100;
    private const int MaxAddressLength = 200;


    // PUT /api/venues/5/location
    // body: { "latitude": .., "longitude": .., "address": "..." }
    // Owner only (class-level [Authorize(Roles = "VenueOwner")]).
    // "address" is optional; when given, it updates the address shown on
    // venue cards so it matches the new pin.
    [HttpPut("{id}/location")]
    public async Task<IActionResult> UpdateVenueLocation(
        int id,
        UpdateVenueLocationDto dto)
    {
        var coordinateError = GeoCoordinates.Validate(
            dto.Latitude,
            dto.Longitude);

        if (coordinateError != null)
        {
            return BadRequest(coordinateError);
        }

        var address = dto.Address?.Trim();

        if (dto.Address != null && string.IsNullOrEmpty(address))
        {
            return BadRequest("Address cannot be empty.");
        }

        if (address != null && address.Length > MaxAddressLength)
        {
            return BadRequest(
                $"Address can be at most {MaxAddressLength} characters.");
        }

        var userId = int.Parse(
            User.FindFirst(ClaimTypes.NameIdentifier)!.Value
        );

        // Same ownership check as the other owner endpoints.
        var venue = await _context.Venues
            .FirstOrDefaultAsync(v =>
                v.Id == id &&
                v.OwnerId == userId
            );

        if (venue == null)
        {
            return Unauthorized("You do not own this venue.");
        }

        // Store at the column's precision (6 decimal places, ~0.1 m).
        venue.Latitude = Math.Round(dto.Latitude!.Value, 6);
        venue.Longitude = Math.Round(dto.Longitude!.Value, 6);

        if (address != null)
        {
            venue.Address = address;
        }

        await _context.SaveChangesAsync();

        return Ok(new
        {
            venue.Id,
            venue.Address,
            venue.Latitude,
            venue.Longitude
        });
    }


    // PUT /api/venues/5/name   body: { "name": "New venue name" }
    // Owner only. The name is read fresh from the database everywhere it
    // appears (venue cards, bookings, invitations), so it updates
    // throughout the app straight away.
    [HttpPut("{id}/name")]
    public async Task<IActionResult> UpdateVenueName(
        int id,
        UpdateVenueNameDto dto)
    {
        var name = dto.Name?.Trim();

        if (string.IsNullOrEmpty(name))
        {
            return BadRequest("Venue name cannot be empty.");
        }

        if (name.Length > MaxNameLength)
        {
            return BadRequest(
                $"Venue name can be at most {MaxNameLength} characters.");
        }

        var userId = int.Parse(
            User.FindFirst(ClaimTypes.NameIdentifier)!.Value
        );

        // Same ownership check as the other owner endpoints.
        var venue = await _context.Venues
            .FirstOrDefaultAsync(v =>
                v.Id == id &&
                v.OwnerId == userId
            );

        if (venue == null)
        {
            return Unauthorized("You do not own this venue.");
        }

        venue.Name = name;

        await _context.SaveChangesAsync();

        return Ok(new
        {
            venue.Id,
            venue.Name
        });
    }
}