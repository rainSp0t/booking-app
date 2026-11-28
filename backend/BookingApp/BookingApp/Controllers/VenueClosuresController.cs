using BookingApp.Data;
using BookingApp.DTOs.Venue;
using BookingApp.Models;
using BookingApp.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using System.Security.Claims;

namespace BookingApp.Controllers;

[ApiController]
[Route("api/[controller]")]
[Authorize(Roles = "VenueOwner")]
public class VenueClosuresController : ControllerBase
{
    private readonly ApplicationDbContext _context;
    private readonly IBookingSessionService _bookingSessionService;

    public VenueClosuresController(
        ApplicationDbContext context,
        IBookingSessionService bookingSessionService)
    {
        _context = context;
        _bookingSessionService = bookingSessionService;
    }


    [HttpGet("venue/{venueId}")]
    public async Task<IActionResult> GetVenueClosures(int venueId)
    {
        var userId = int.Parse(
            User.FindFirst(ClaimTypes.NameIdentifier)!.Value
        );

        var venue = await _context.Venues
            .FirstOrDefaultAsync(v =>
                v.Id == venueId &&
                v.OwnerId == userId
            );

        if (venue == null)
        {
            return Unauthorized(
                "You do not own this venue."
            );
        }

        var closures = await _context.VenueClosures
            .Where(c => c.VenueId == venueId)
            .OrderBy(c => c.Date)
            .Select(c => new
            {
                c.Id,
                c.VenueId,
                c.Date,
                c.Reason
            })
            .ToListAsync();

        return Ok(closures);
    }


    [HttpGet("public/venue/{venueId}")]
    [AllowAnonymous]
    public async Task<IActionResult> GetPublicVenueClosures(int venueId)
    {
        var venueExists = await _context.Venues
            .AnyAsync(v => v.Id == venueId);

        if (!venueExists)
        {
            return NotFound("Venue not found.");
        }

        var closures = await _context.VenueClosures
            .Where(c => c.VenueId == venueId)
            .OrderBy(c => c.Date)
            .Select(c => new
            {
                c.Date
            })
            .ToListAsync();

        return Ok(closures);
    }


    [HttpPost]
    public async Task<IActionResult> CreateVenueClosure(
        CreateVenueClosureDto dto)
    {
        var userId = int.Parse(
            User.FindFirst(ClaimTypes.NameIdentifier)!.Value
        );

        var closureDate = dto.Date.Date;

        if (closureDate < DateTime.Today)
        {
            return BadRequest(
                "A venue closure must be for today or a future date."
            );
        }

        var venue = await _context.Venues
            .FirstOrDefaultAsync(v =>
                v.Id == dto.VenueId &&
                v.OwnerId == userId
            );

        if (venue == null)
        {
            return Unauthorized(
                "You do not own this venue."
            );
        }

        var existingClosure = await _context.VenueClosures
            .AnyAsync(c =>
                c.VenueId == dto.VenueId &&
                c.Date == closureDate
            );

        if (existingClosure)
        {
            return BadRequest(
                "The venue is already closed on this date."
            );
        }

        var affectedBookings = await _context.Bookings
            .Where(b =>
                b.Court!.VenueId == dto.VenueId &&
                b.StartTime.Date == closureDate &&
                b.Status != "Cancelled"
            )
            .ToListAsync();

        if (affectedBookings.Count > 0 &&
            !dto.CancelAffectedBookings)
        {
            return Conflict(new
            {
                Message =
                    "There are existing bookings on this date.",
                AffectedBookingCount =
                    affectedBookings.Count
            });
        }

        if (dto.CancelAffectedBookings)
        {
            foreach (var booking in affectedBookings)
            {
                booking.Status = "Cancelled";
            }

            // Cancel every invited/joined player in those sessions too.
            await _bookingSessionService.CancelParticipantsAsync(
                affectedBookings.Select(b => b.Id).ToList());
        }

        var closure = new VenueClosure
        {
            VenueId = dto.VenueId,
            Date = closureDate,
            Reason = string.IsNullOrWhiteSpace(dto.Reason)
                ? null
                : dto.Reason.Trim()
        };

        _context.VenueClosures.Add(closure);

        try
        {
            await _context.SaveChangesAsync();
        }
        catch (DbUpdateConcurrencyException)
        {
            // A player accepted, left or was invited to one of the affected
            // bookings at the same moment. Nothing was saved.
            return Conflict(
                "Bookings on this date changed at the same time. Please try again."
            );
        }

        return Ok(new
        {
            closure.Id,
            closure.VenueId,
            closure.Date,
            closure.Reason,
            CancelledBookingCount =
                affectedBookings.Count
        });
    }


    [HttpDelete("{id}")]
    public async Task<IActionResult> DeleteVenueClosure(int id)
    {
        var userId = int.Parse(
            User.FindFirst(ClaimTypes.NameIdentifier)!.Value
        );

        var closure = await _context.VenueClosures
            .FirstOrDefaultAsync(c => c.Id == id);

        if (closure == null)
        {
            return NotFound(
                "Venue closure not found."
            );
        }

        var venue = await _context.Venues
            .FirstOrDefaultAsync(v =>
                v.Id == closure.VenueId &&
                v.OwnerId == userId
            );

        if (venue == null)
        {
            return Unauthorized(
                "You do not own this venue."
            );
        }

        _context.VenueClosures.Remove(closure);

        await _context.SaveChangesAsync();

        return Ok(new
        {
            Message =
                "Venue closure deleted successfully."
        });
    }
}