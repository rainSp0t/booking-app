namespace BookingApp.DTOs.BookingSession;

public class InvitePlayerDto
{
    // Email address of the registered BookingApp user to invite.
    // Validated by BookingSessionService so errors use the same
    // { "message": "..." } shape as the rest of the invitation API.
    public string Email { get; set; } = string.Empty;
}
