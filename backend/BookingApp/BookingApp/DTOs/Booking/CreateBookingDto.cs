namespace BookingApp.DTOs.Booking;

/// <summary>
/// A new booking of 1 to 3 slots on the same day at one venue.
///
/// Send the slots in Slots. The single CourtId / StartTime / EndTime
/// fields are still accepted for one-slot bookings, so older callers
/// keep working; they are ignored when Slots is given.
/// </summary>
public class CreateBookingDto
{
    public List<CreateBookingSlotDto>? Slots { get; set; }

    public int CourtId { get; set; }

    public DateTime StartTime { get; set; }

    public DateTime EndTime { get; set; }
}

public class CreateBookingSlotDto
{
    public int CourtId { get; set; }

    public DateTime StartTime { get; set; }

    public DateTime EndTime { get; set; }
}
