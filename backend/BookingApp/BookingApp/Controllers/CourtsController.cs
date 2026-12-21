using BookingApp.Data;
using BookingApp.DTOs.Court;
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
public class CourtsController : ControllerBase
{
    private const int MaxCourtNameLength = 100;
    private const int MaxCourtDescriptionLength = 500;

    private readonly ApplicationDbContext _context;
    private readonly IBookingSessionService _bookingSessionService;

    public CourtsController(
        ApplicationDbContext context,
        IBookingSessionService bookingSessionService)
    {
        _context = context;
        _bookingSessionService = bookingSessionService;
    }


    [HttpPost]
    public async Task<IActionResult> CreateCourt(CreateCourtDto dto)
    {
        var userId = int.Parse(
            User.FindFirst(ClaimTypes.NameIdentifier)!.Value
        );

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

        var court = new Court
        {
            VenueId = dto.VenueId,
            Name = dto.Name,
            Description = dto.Description,
            IsActive = true,
            CreatedAt = DateTime.UtcNow
        };


        _context.Courts.Add(court);

        await _context.SaveChangesAsync();


        return Ok(new
        {
            court.Id,
            court.VenueId,
            court.Name,
            court.Description,
            court.IsActive,
            court.CreatedAt
        });
    }


    // PUT /api/courts/5   body: { "name": "...", "description": "..." }
    [HttpPut("{courtId}")]
    public async Task<IActionResult> UpdateCourt(
        int courtId,
        UpdateCourtDto dto)
    {
        var name = dto.Name?.Trim();
        var description = dto.Description?.Trim() ?? string.Empty;

        if (string.IsNullOrEmpty(name))
        {
            return BadRequest("Court name cannot be empty.");
        }

        if (name.Length > MaxCourtNameLength)
        {
            return BadRequest(
                $"Court name can be at most {MaxCourtNameLength} characters.");
        }

        if (description.Length > MaxCourtDescriptionLength)
        {
            return BadRequest(
                $"Description can be at most {MaxCourtDescriptionLength} characters.");
        }

        var court = await FindOwnedCourtAsync(courtId);

        if (court == null)
        {
            return Unauthorized("You do not own this court's venue.");
        }

        court.Name = name;
        court.Description = description;

        await _context.SaveChangesAsync();

        return Ok(new
        {
            court.Id,
            court.VenueId,
            court.Name,
            court.Description,
            court.IsActive
        });
    }


    // PATCH /api/courts/5/status
    // body: { "isActive": false, "cancelAffectedBookings": false }
    //
    // Deactivating takes a court out of use (players can't see or book
    // it) while keeping its booking history. If it has upcoming bookings,
    // the owner is asked first (409 with the count), then can confirm
    // with cancelAffectedBookings = true - the same pattern as closures.
    [HttpPatch("{courtId}/status")]
    public async Task<IActionResult> UpdateCourtStatus(
        int courtId,
        UpdateCourtStatusDto dto)
    {
        var court = await FindOwnedCourtAsync(courtId);

        if (court == null)
        {
            return Unauthorized("You do not own this court's venue.");
        }

        if (court.IsActive == dto.IsActive)
        {
            return Ok(new
            {
                court.Id,
                court.IsActive,
                CancelledBookingCount = 0
            });
        }

        var cancelledBookingCount = 0;

        if (!dto.IsActive)
        {
            var now = DateTime.Now;

            // Any booking with an upcoming slot on this court. A booking
            // with several slots is cancelled as a whole, because its
            // players booked them together as one session.
            var upcomingBookings = await _context.Bookings
                .Where(b =>
                    b.Status != "Cancelled" &&
                    b.Slots.Any(slot =>
                        slot.CourtId == courtId &&
                        slot.StartTime > now)
                )
                .ToListAsync();

            if (upcomingBookings.Count > 0 && !dto.CancelAffectedBookings)
            {
                return Conflict(new
                {
                    Message = "This court has upcoming bookings.",
                    AffectedBookingCount = upcomingBookings.Count
                });
            }

            foreach (var booking in upcomingBookings)
            {
                booking.Status = "Cancelled";
            }

            // Cancel everyone in those sessions too.
            await _bookingSessionService.CancelParticipantsAsync(
                upcomingBookings.Select(b => b.Id).ToList());

            cancelledBookingCount = upcomingBookings.Count;
        }

        court.IsActive = dto.IsActive;

        try
        {
            await _context.SaveChangesAsync();
        }
        catch (DbUpdateConcurrencyException)
        {
            // A player changed one of those bookings at the same moment.
            return Conflict(
                "Bookings on this court changed at the same time. Please try again."
            );
        }

        return Ok(new
        {
            court.Id,
            court.IsActive,
            CancelledBookingCount = cancelledBookingCount
        });
    }


    // DELETE /api/courts/5
    // Only for courts that have never been booked (e.g. added by mistake).
    // Courts with booking history must be deactivated instead, so past
    // bookings keep pointing at a real court.
    [HttpDelete("{courtId}")]
    public async Task<IActionResult> DeleteCourt(int courtId)
    {
        var court = await FindOwnedCourtAsync(courtId);

        if (court == null)
        {
            return Unauthorized("You do not own this court's venue.");
        }

        var hasBookings =
            await _context.BookingSlots.AnyAsync(slot => slot.CourtId == courtId) ||
            await _context.Bookings.AnyAsync(b => b.CourtId == courtId);

        if (hasBookings)
        {
            return Conflict(
                "This court has bookings, so it can't be deleted. " +
                "Deactivate it instead to stop new bookings."
            );
        }

        _context.Courts.Remove(court);

        await _context.SaveChangesAsync();

        return Ok(new
        {
            Message = "Court deleted."
        });
    }


    // Finds a court only if it belongs to a venue the current user owns.
    private async Task<Court?> FindOwnedCourtAsync(int courtId)
    {
        var userId = int.Parse(
            User.FindFirst(ClaimTypes.NameIdentifier)!.Value
        );

        return await _context.Courts
            .FirstOrDefaultAsync(c =>
                c.Id == courtId &&
                c.Venue!.OwnerId == userId
            );
    }


    [HttpGet("{courtId}/availability")]
    [AllowAnonymous]
    public async Task<IActionResult> GetAvailability(
    int courtId,
    DateTime date)
    {
        var requestedDate = date.Date;

        var court = await _context.Courts
            .Include(c => c.Venue)
            .ThenInclude(v => v.OpeningHours)
            .FirstOrDefaultAsync(c => c.Id == courtId);

        if (court == null)
        {
            return NotFound();
        }

        // A deactivated court has no bookable slots.
        if (!court.IsActive)
        {
            return Ok(new List<AvailabilitySlotDto>());
        }

        // Check for a one-time closure first.
        // A specific closure overrides the normal weekly schedule.
        var venueClosure = await _context.VenueClosures
            .FirstOrDefaultAsync(c =>
                c.VenueId == court.VenueId &&
                c.Date == requestedDate
            );

        if (venueClosure != null)
        {
            return Ok(new List<AvailabilitySlotDto>());
        }

        var openingHours = court.Venue?.OpeningHours
            .FirstOrDefault(o =>
                o.DayOfWeek == requestedDate.DayOfWeek
            );

        if (openingHours == null)
        {
            return BadRequest(
                "Opening hours are not configured for this day."
            );
        }

        if (openingHours.IsClosed)
        {
            return BadRequest(
                "Venue is closed on this day."
            );
        }

        var currentSlot =
            requestedDate + openingHours.OpenTime;

        var closingTime =
            requestedDate + openingHours.CloseTime;


        if (requestedDate == DateTime.Today)
        {
            var now = DateTime.Now;

            if (currentSlot < now)
            {
                var elapsedMinutes =
                    (int)(now - currentSlot).TotalMinutes;

                var durationMinutes =
                    court.Venue!.BookingDurationMinutes;

                var periods =
                    (elapsedMinutes + durationMinutes - 1)
                    / durationMinutes;

                currentSlot = currentSlot.AddMinutes(
                    periods * durationMinutes
                );
            }
        }


        var slotDuration = TimeSpan.FromMinutes(
            court.Venue!.BookingDurationMinutes
        );

        // Every non-cancelled booked slot on this court that day,
        // including slots from multi-slot bookings.
        var dayStart = requestedDate;
        var dayEnd = requestedDate.AddDays(1);

        var bookedSlots = await _context.BookingSlots
            .Where(slot =>
                slot.CourtId == courtId &&
                slot.Booking!.Status != "Cancelled" &&
                slot.StartTime < dayEnd &&
                slot.EndTime > dayStart)
            .Select(slot => new { slot.StartTime, slot.EndTime })
            .ToListAsync();

        var slots = new List<AvailabilitySlotDto>();

        while (currentSlot + slotDuration <= closingTime)
        {
            var slotEnd = currentSlot + slotDuration;

            var booked = bookedSlots.Any(b =>
                currentSlot < b.EndTime &&
                slotEnd > b.StartTime
            );

            slots.Add(new AvailabilitySlotDto
            {
                StartTime = currentSlot,
                EndTime = slotEnd,
                Available = !booked
            });

            currentSlot = slotEnd;
        }

        return Ok(slots);
    }
}