namespace BookingApp.Models;

/// <summary>
/// One player's place in a booking session.
/// An invitation is simply a participant row with status Pending;
/// accepting it changes the same row to Accepted.
/// The booking creator (host) also has a row, so slot counting is uniform.
/// </summary>
public class BookingParticipant
{
    public int Id { get; set; }

    public int BookingId { get; set; }

    public int UserId { get; set; }

    public BookingParticipantStatus Status { get; set; }

    // When the invitation was sent. For the host, the booking creation time.
    public DateTime InvitedAt { get; set; }

    // When the player last accepted, declined or withdrew.
    public DateTime? RespondedAt { get; set; }


    // Navigation Properties

    public Booking? Booking { get; set; }

    public User? User { get; set; }
}
