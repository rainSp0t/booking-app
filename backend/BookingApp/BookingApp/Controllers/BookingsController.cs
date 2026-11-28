using BookingApp.Data;
using BookingApp.DTOs.Booking;
using BookingApp.Models;
using BookingApp.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using System.Security.Claims;

namespace BookingApp.Controllers;

[ApiController]
[Route("api/[controller]")]
[Authorize]
public class BookingsController : ControllerBase
{
    private readonly ApplicationDbContext _context;
    private readonly IBookingSessionService _bookingSessionService;

    public BookingsController(
        ApplicationDbContext context,
        IBookingSessionService bookingSessionService)
    {
        _context = context;
        _bookingSessionService = bookingSessionService;
    }

    [HttpPost]
    public async Task<IActionResult> CreateBooking(CreateBookingDto dto)
    {
        var userId = int.Parse(
            User.FindFirst(ClaimTypes.NameIdentifier)!.Value
        );

        var court = await _context.Courts
            .Include(c => c.Venue)
            .FirstOrDefaultAsync(c => c.Id == dto.CourtId);

        if (court == null)
        {
            return NotFound("Court not found.");
        }

        // Owners can take a court out of use (e.g. for repairs).
        if (!court.IsActive)
        {
            return BadRequest("This court is currently unavailable for booking.");
        }


        if (dto.StartTime <= DateTime.Now)
        {
            return BadRequest(
                "Cannot create a booking for a time that has already started."
            );
        }


        var openingHours = _context.OpeningHours.FirstOrDefault(
            oh =>
                oh.VenueId == court.VenueId &&
                oh.DayOfWeek == dto.StartTime.DayOfWeek
        );

        if (openingHours == null)
        {
            return BadRequest("Venue opening hours not configured.");
        }

        if (openingHours.IsClosed)
        {
            return BadRequest("Venue is closed on this day.");
        }

        if (dto.EndTime.Date != dto.StartTime.Date)
        {
            return BadRequest("Booking cannot span multiple days.");
        }

        // Bug fix: one-off venue closures were only hidden in the
        // frontend, so a direct API request could still book a closed day.
        var bookingDate = dto.StartTime.Date;

        var venueIsClosed = await _context.VenueClosures.AnyAsync(c =>
            c.VenueId == court.VenueId &&
            c.Date == bookingDate
        );

        if (venueIsClosed)
        {
            return BadRequest("The venue is closed on this date.");
        }


        if (dto.StartTime.TimeOfDay < openingHours.OpenTime ||
            dto.EndTime > dto.StartTime.Date.Add(openingHours.CloseTime))
        {
            return BadRequest("Booking is outside venue opening hours.");
        }

        var bookingDuration = dto.EndTime - dto.StartTime;

        if (bookingDuration.TotalMinutes != court.Venue.BookingDurationMinutes)
        {
            return BadRequest("Invalid booking duration.");
        }

        // Validate booking starts on a valid time slot boundary
        if (court.Venue.BookingDurationMinutes == 60 &&
            dto.StartTime.Minute != 0)
        {
            return BadRequest("Hourly bookings must start on the hour.");
        }

        if (court.Venue.BookingDurationMinutes == 30 &&
            dto.StartTime.Minute != 0 &&
            dto.StartTime.Minute != 30)
        {
            return BadRequest("30-minute bookings must start on the hour or half hour.");
        }

        // Bug fix: cancelled bookings no longer block the slot, so a
        // cancelled time can be booked again (this matches the
        // availability endpoint, which already ignored cancelled ones).
        var conflictingBooking = _context.Bookings.Any(
            b =>
                b.CourtId == dto.CourtId &&
                b.Status != "Cancelled" &&
                dto.StartTime < b.EndTime &&
                dto.EndTime > b.StartTime
        );

        if (conflictingBooking)
        {
            return BadRequest("This time slot is already booked.");
        }

        var booking = new Booking
        {
            UserId = userId,
            CourtId = dto.CourtId,
            StartTime = dto.StartTime,
            EndTime = dto.EndTime,
            Status = "Confirmed",
            CreatedAt = DateTime.UtcNow
        };

        // Sets the player capacity and adds the creator as the host,
        // occupying the first slot. Saved together with the booking.
        _bookingSessionService.InitialiseSession(booking);

        _context.Bookings.Add(booking);

        await _context.SaveChangesAsync();

        return Ok(new
        {
            booking.Id,
            booking.UserId,
            booking.CourtId,
            booking.StartTime,
            booking.EndTime,
            booking.Status,
            booking.MaxPlayers,
            booking.CreatedAt
        });
    }


    [HttpGet("my-bookings")]
    public async Task<IActionResult> GetMyBookings()
    {
        var userId = int.Parse(
            User.FindFirst(ClaimTypes.NameIdentifier)!.Value
        );

        // Bookings I created, plus sessions I joined as a guest.
        // Guests whose session was cancelled (participant status
        // Cancelled) still see it, marked as cancelled. Pending
        // invitations are not bookings yet: they appear on the
        // Invitations page instead.
        var result = await _context.Bookings
            .Where(b =>
                b.UserId == userId ||
                b.Participants.Any(p =>
                    p.UserId == userId &&
                    (p.Status == BookingParticipantStatus.Accepted ||
                     p.Status == BookingParticipantStatus.Cancelled))
            )
            .OrderBy(b => b.StartTime)
            .Select(b => new BookingSummaryDto
            {
                Id = b.Id,
                VenueName = b.Court!.Venue!.Name,
                CourtName = b.Court.Name,
                StartTime = b.StartTime,
                EndTime = b.EndTime,
                Status = b.Status,
                IsHost = b.UserId == userId,
                HostName = b.User!.FirstName + " " + b.User.LastName,
                AcceptedCount = b.Participants.Count(p =>
                    p.Status == BookingParticipantStatus.Accepted),
                MaxPlayers = b.MaxPlayers
            })
            .ToListAsync();

        return Ok(result);
    }

    [HttpPatch("{bookingId}/cancel")]
    public async Task<IActionResult> CancelBooking(int bookingId)
    {
        var userId = int.Parse(
            User.FindFirst(ClaimTypes.NameIdentifier)!.Value
        );

        var booking = await _context.Bookings
            .FirstOrDefaultAsync(b => b.Id == bookingId);

        if (booking == null)
        {
            return NotFound("Booking not found.");
        }

        if (booking.UserId != userId)
        {
            return Forbid();
        }

        if (booking.Status == "Cancelled")
        {
            return BadRequest("Booking is already cancelled.");
        }

        // Bug fix: booking times are stored in local time (CreateBooking
        // compares them with DateTime.Now), so compare with local time
        // here too. Using UtcNow let players cancel bookings that had
        // already started, by up to the UTC offset (13 hours in NZ).
        if (booking.StartTime <= DateTime.Now)
        {
            return BadRequest(
                "Cannot cancel a booking that has already started."
            );
        }

        booking.Status = "Cancelled";

        // Everyone invited to or joined in the session is cancelled too.
        // Saved in the same SaveChanges, so both happen or neither does.
        await _bookingSessionService.CancelParticipantsAsync(
            new[] { booking.Id });

        try
        {
            await _context.SaveChangesAsync();
        }
        catch (DbUpdateConcurrencyException)
        {
            // Someone accepted, left or was invited at the same moment,
            // so the booking's RowVersion changed. Nothing was saved.
            return Conflict(
                "This booking was changed at the same time. Please try again."
            );
        }

        return Ok(new
        {
            Message = "Booking cancelled successfully."
        });
    }

    [HttpGet("venue/{venueId}")]
    [Authorize(Roles = "VenueOwner")]
    public async Task<IActionResult> GetVenueBookings(int venueId)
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

        var bookings = await _context.Bookings
            .Where(b => b.Court!.VenueId == venueId)
            .OrderBy(b => b.StartTime)
            .Select(b => new BookingSummaryDto
            {
                Id = b.Id,
                VenueName = venue.Name,
                CourtName = b.Court!.Name,
                StartTime = b.StartTime,
                EndTime = b.EndTime,
                Status = b.Status,
                IsHost = b.UserId == userId,
                HostName = b.User!.FirstName + " " + b.User.LastName,
                AcceptedCount = b.Participants.Count(p =>
                    p.Status == BookingParticipantStatus.Accepted),
                MaxPlayers = b.MaxPlayers
            })
            .ToListAsync();

        return Ok(bookings);
    }


    // PATCH /api/bookings/5/cancel-by-venue
    // Lets a venue owner cancel one booking at their venue (e.g. a court
    // needs repairs), without closing the whole venue for the day.
    // Everyone in the booking's session is cancelled too.
    [HttpPatch("{bookingId}/cancel-by-venue")]
    [Authorize(Roles = "VenueOwner")]
    public async Task<IActionResult> CancelBookingByVenue(int bookingId)
    {
        var userId = int.Parse(
            User.FindFirst(ClaimTypes.NameIdentifier)!.Value
        );

        var booking = await _context.Bookings
            .Include(b => b.Court)
                .ThenInclude(c => c!.Venue)
            .FirstOrDefaultAsync(b => b.Id == bookingId);

        if (booking == null)
        {
            return NotFound("Booking not found.");
        }

        // Same ownership rule as the other owner endpoints: only the
        // owner of the venue this booking is at.
        if (booking.Court?.Venue?.OwnerId != userId)
        {
            return Unauthorized("You do not own this venue.");
        }

        if (booking.Status == "Cancelled")
        {
            return BadRequest("Booking is already cancelled.");
        }

        if (booking.StartTime <= DateTime.Now)
        {
            return BadRequest(
                "Cannot cancel a booking that has already started."
            );
        }

        booking.Status = "Cancelled";

        await _bookingSessionService.CancelParticipantsAsync(
            new[] { booking.Id });

        try
        {
            await _context.SaveChangesAsync();
        }
        catch (DbUpdateConcurrencyException)
        {
            return Conflict(
                "This booking was changed at the same time. Please try again."
            );
        }

        return Ok(new
        {
            Message = "Booking cancelled."
        });
    }

}