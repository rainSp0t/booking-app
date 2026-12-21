namespace BookingApp.DTOs.Booking;

/// <summary>
/// One court/time slot of a booking, as sent to the frontend.
/// </summary>
public class BookingSlotDto
{
    public int CourtId { get; set; }

    public string CourtName { get; set; } = string.Empty;

    public DateTime StartTime { get; set; }

    public DateTime EndTime { get; set; }
}
