namespace BookingApp.Models;

public class Booking
{
    public int Id { get; set; }


    public int UserId { get; set; }

    public int CourtId { get; set; }


    public DateTime StartTime { get; set; }

    public DateTime EndTime { get; set; }


    public string Status { get; set; } = string.Empty;

    public DateTime CreatedAt { get; set; }


    // Maximum number of Accepted players, including the host.
    // Set when the booking is created (4 per court booked).
    public int MaxPlayers { get; set; }


    // Concurrency token. SQL Server changes this value on every update
    // of the row, so EF Core can detect two requests changing the same
    // booking at the same time (e.g. two players accepting the last slot).
    public byte[] RowVersion { get; set; } = Array.Empty<byte>();


    // Navigation Properties

    public User? User { get; set; }

    public Court? Court { get; set; }

    public List<BookingParticipant> Participants { get; set; } = new();
}