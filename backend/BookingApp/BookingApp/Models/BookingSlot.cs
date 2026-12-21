namespace BookingApp.Models;

/// <summary>
/// One court-and-time slot inside a booking. A booking (the shared
/// session with its host, players and invitations) has 1 to 3 slots,
/// all on the same day at the same venue, on any courts and times.
/// </summary>
public class BookingSlot
{
    public int Id { get; set; }

    public int BookingId { get; set; }

    public int CourtId { get; set; }

    public DateTime StartTime { get; set; }

    public DateTime EndTime { get; set; }


    // Navigation Properties

    public Booking? Booking { get; set; }

    public Court? Court { get; set; }
}
