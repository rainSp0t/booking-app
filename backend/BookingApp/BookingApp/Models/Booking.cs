namespace BookingApp.Models;

public class Booking
{
    public int Id { get; set; }


    public int UserId { get; set; }


    // Summary of the booking's slots (see Slots for the full list):
    // CourtId is the first slot's court (all slots are at the same venue),
    // StartTime is the earliest slot start and EndTime the latest slot end.
    // Keeping these lets lists, sorting and "has it started?" checks work
    // without loading every slot.
    public int CourtId { get; set; }

    public DateTime StartTime { get; set; }

    public DateTime EndTime { get; set; }


    public string Status { get; set; } = string.Empty;

    public DateTime CreatedAt { get; set; }


    // Maximum number of Accepted players, including the host.
    // Set when the booking is created: 4 per court booked at the same
    // time (e.g. 6pm on two courts = 8; 6pm and 7pm on one court = 4).
    public int MaxPlayers { get; set; }


    // Concurrency token. SQL Server changes this value on every update
    // of the row, so EF Core can detect two requests changing the same
    // booking at the same time (e.g. two players accepting the last slot).
    public byte[] RowVersion { get; set; } = Array.Empty<byte>();


    // Navigation Properties

    public User? User { get; set; }

    public Court? Court { get; set; }

    // The 1 to 3 court/time slots this booking covers.
    public List<BookingSlot> Slots { get; set; } = new();

    public List<BookingParticipant> Participants { get; set; } = new();
}