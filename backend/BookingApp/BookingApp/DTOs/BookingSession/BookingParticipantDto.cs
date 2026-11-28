namespace BookingApp.DTOs.BookingSession;

public class BookingParticipantDto
{
    public int Id { get; set; }

    public int UserId { get; set; }

    public string FirstName { get; set; } = string.Empty;

    public string LastName { get; set; } = string.Empty;

    // Only filled in when the host is viewing the session,
    // so players' email addresses are not shared with each other.
    public string? Email { get; set; }

    public string Status { get; set; } = string.Empty;

    public bool IsHost { get; set; }

    public DateTime InvitedAt { get; set; }

    public DateTime? RespondedAt { get; set; }
}
