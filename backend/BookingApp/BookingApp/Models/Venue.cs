namespace BookingApp.Models;

public class Venue
{
    public int Id { get; set; }

    public int OwnerId { get; set; }

    public string Name { get; set; } = string.Empty;

    public string Description { get; set; } = string.Empty;

    public string Address { get; set; } = string.Empty;

    public string ContactNumber { get; set; } = string.Empty;

    public int BookingDurationMinutes { get; set; }

    public DateTime CreatedAt { get; set; }


    // Geographic location, set by the venue owner. Null until the owner
    // provides it; venues without coordinates are simply left out of
    // "near me" distance searches. Stored as decimal(9,6): 6 decimal
    // places is accurate to about 0.1 metres.
    public decimal? Latitude { get; set; }

    public decimal? Longitude { get; set; }


    // Navigation Properties

    public User? Owner { get; set; }

    public List<Court> Courts { get; set; } = new();

    public List<OpeningHours> OpeningHours { get; set; } = new();
}