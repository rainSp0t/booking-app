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

    // POST /api/bookings
    // body: { "slots": [ { "courtId", "startTime", "endTime" }, ... ] }
    //
    // Creates one booking (a shared session) covering 1 to 3 slots on the
    // same day at one venue, on any courts and times. Every slot is checked
    // the same way a single booking always was.
    [HttpPost]
    public async Task<IActionResult> CreateBooking(CreateBookingDto dto)
    {
        var userId = int.Parse(
            User.FindFirst(ClaimTypes.NameIdentifier)!.Value
        );

        // Older callers send one slot in the top-level fields.
        var requested = dto.Slots is { Count: > 0 }
            ? dto.Slots
            : new List<CreateBookingSlotDto>
            {
                new()
                {
                    CourtId = dto.CourtId,
                    StartTime = dto.StartTime,
                    EndTime = dto.EndTime
                }
            };

        if (requested.Count > BookingSessionRules.MaxSlotsPerBooking)
        {
            return BadRequest(
                $"A booking can include at most {BookingSessionRules.MaxSlotsPerBooking} time slots."
            );
        }

        if (requested
            .GroupBy(s => (s.CourtId, s.StartTime))
            .Any(group => group.Count() > 1))
        {
            return BadRequest("The same time slot was selected more than once.");
        }


        // ----- Courts: must exist, be active and share one venue -----

        var courtIds = requested.Select(s => s.CourtId).Distinct().ToList();

        var courts = await _context.Courts
            .Include(c => c.Venue)
            .Where(c => courtIds.Contains(c.Id))
            .ToListAsync();

        if (courts.Count != courtIds.Count)
        {
            return NotFound("Court not found.");
        }

        if (courts.Select(c => c.VenueId).Distinct().Count() > 1)
        {
            return BadRequest("All slots in a booking must be at the same venue.");
        }

        // Owners can take a court out of use (e.g. for repairs).
        var inactiveCourt = courts.FirstOrDefault(c => !c.IsActive);

        if (inactiveCourt != null)
        {
            return BadRequest(
                $"{inactiveCourt.Name} is currently unavailable for booking."
            );
        }

        var venue = courts[0].Venue!;
        var courtNames = courts.ToDictionary(c => c.Id, c => c.Name);


        // ----- Day: same day for every slot, open, not closed -----

        var bookingDate = requested[0].StartTime.Date;

        if (requested.Any(s =>
                s.StartTime.Date != bookingDate ||
                s.EndTime.Date != bookingDate))
        {
            return BadRequest("All slots in a booking must be on the same day.");
        }

        if (requested.Any(s => s.StartTime <= DateTime.Now))
        {
            return BadRequest(
                "Cannot create a booking for a time that has already started."
            );
        }

        var openingHours = await _context.OpeningHours.FirstOrDefaultAsync(
            oh =>
                oh.VenueId == venue.Id &&
                oh.DayOfWeek == bookingDate.DayOfWeek
        );

        if (openingHours == null)
        {
            return BadRequest("Venue opening hours not configured.");
        }

        if (openingHours.IsClosed)
        {
            return BadRequest("Venue is closed on this day.");
        }

        // One-off closures are enforced here too, not only in the frontend.
        var venueIsClosed = await _context.VenueClosures.AnyAsync(c =>
            c.VenueId == venue.Id &&
            c.Date == bookingDate
        );

        if (venueIsClosed)
        {
            return BadRequest("The venue is closed on this date.");
        }


        // ----- Each slot: hours, length and start time -----

        foreach (var slot in requested)
        {
            if (slot.StartTime.TimeOfDay < openingHours.OpenTime ||
                slot.EndTime > bookingDate.Add(openingHours.CloseTime))
            {
                return BadRequest("Booking is outside venue opening hours.");
            }

            if ((slot.EndTime - slot.StartTime).TotalMinutes !=
                venue.BookingDurationMinutes)
            {
                return BadRequest("Invalid booking duration.");
            }

            // Slots must start on a slot boundary.
            if (venue.BookingDurationMinutes == 60 &&
                slot.StartTime.Minute != 0)
            {
                return BadRequest("Hourly bookings must start on the hour.");
            }

            if (venue.BookingDurationMinutes == 30 &&
                slot.StartTime.Minute != 0 &&
                slot.StartTime.Minute != 30)
            {
                return BadRequest(
                    "30-minute bookings must start on the hour or half hour.");
            }
        }

        // Two requested slots on the same court must not overlap.
        var overlapsItself = requested.Any(a => requested.Any(b =>
            !ReferenceEquals(a, b) &&
            a.CourtId == b.CourtId &&
            a.StartTime < b.EndTime &&
            a.EndTime > b.StartTime));

        if (overlapsItself)
        {
            return BadRequest("Two of the selected slots overlap on the same court.");
        }


        // ----- Not already booked (cancelled bookings don't count) -----

        foreach (var slot in requested)
        {
            var taken = await _context.BookingSlots.AnyAsync(existing =>
                existing.CourtId == slot.CourtId &&
                existing.Booking!.Status != "Cancelled" &&
                slot.StartTime < existing.EndTime &&
                slot.EndTime > existing.StartTime);

            if (taken)
            {
                return BadRequest(
                    $"{courtNames[slot.CourtId]} at " +
                    $"{slot.StartTime:h:mm tt} is already booked."
                );
            }
        }


        // ----- Create the booking and its slots -----

        var slots = requested
            .OrderBy(s => s.StartTime)
            .ThenBy(s => courtNames[s.CourtId])
            .Select(s => new BookingSlot
            {
                CourtId = s.CourtId,
                StartTime = s.StartTime,
                EndTime = s.EndTime
            })
            .ToList();

        var booking = new Booking
        {
            UserId = userId,

            // Summary of the slots (see Booking.cs).
            CourtId = slots[0].CourtId,
            StartTime = slots.Min(s => s.StartTime),
            EndTime = slots.Max(s => s.EndTime),

            Status = "Confirmed",
            CreatedAt = DateTime.UtcNow,
            Slots = slots
        };

        // Capacity is 4 players per court booked at the same time; the
        // creator is added as the host, occupying the first player slot.
        _bookingSessionService.InitialiseSession(
            booking,
            BookingSessionRules.MaxConcurrentCourts(slots));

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
            booking.CreatedAt,
            Slots = slots.Select(s => new BookingSlotDto
            {
                CourtId = s.CourtId,
                CourtName = courtNames[s.CourtId],
                StartTime = s.StartTime,
                EndTime = s.EndTime
            })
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
                MaxPlayers = b.MaxPlayers,
                Slots = b.Slots
                    .OrderBy(slot => slot.StartTime)
                    .ThenBy(slot => slot.Court!.Name)
                    .Select(slot => new BookingSlotDto
                    {
                        CourtId = slot.CourtId,
                        CourtName = slot.Court!.Name,
                        StartTime = slot.StartTime,
                        EndTime = slot.EndTime
                    })
                    .ToList()
            })
            .ToListAsync();

        SummariseCourtNames(result);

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
                MaxPlayers = b.MaxPlayers,
                Slots = b.Slots
                    .OrderBy(slot => slot.StartTime)
                    .ThenBy(slot => slot.Court!.Name)
                    .Select(slot => new BookingSlotDto
                    {
                        CourtId = slot.CourtId,
                        CourtName = slot.Court!.Name,
                        StartTime = slot.StartTime,
                        EndTime = slot.EndTime
                    })
                    .ToList()
            })
            .ToListAsync();

        SummariseCourtNames(bookings);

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

    // "Court 1, Court 2" when a booking's slots use more than one court.
    private static void SummariseCourtNames(List<BookingSummaryDto> bookings)
    {
        foreach (var booking in bookings.Where(b => b.Slots.Count > 0))
        {
            booking.CourtName = string.Join(
                ", ",
                booking.Slots.Select(slot => slot.CourtName).Distinct());
        }
    }

}
