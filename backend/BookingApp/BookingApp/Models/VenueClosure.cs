namespace BookingApp.Models;

public class VenueClosure
{
    public int Id { get; set; }

    public int VenueId { get; set; }

    public DateTime Date { get; set; }

    public string? Reason { get; set; }
}