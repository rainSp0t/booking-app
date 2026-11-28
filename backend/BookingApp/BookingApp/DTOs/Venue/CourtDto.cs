namespace BookingApp.DTOs.Venue;

public class CourtDto
{
    public int Id { get; set; }

    public string Name { get; set; } = string.Empty;

    public string Description { get; set; } = string.Empty;

    // False when the owner has taken the court out of use.
    public bool IsActive { get; set; }
}