using BookingApp.DTOs.BookingSession;
using BookingApp.Models;

namespace BookingApp.Services;

/// <summary>
/// Business rules for multiplayer booking sessions:
/// inviting players, accepting/declining, leaving and removal.
/// Controllers call this interface; ASP.NET Core supplies the
/// implementation through dependency injection.
/// </summary>
public interface IBookingSessionService
{
    // ----- Used by other booking code (wired up in step 3) -----

    /// <summary>
    /// Sets a new booking's capacity and adds its creator as the
    /// Accepted host participant. Call before saving a new booking.
    /// </summary>
    void InitialiseSession(Booking booking, int courtCount = 1);

    /// <summary>
    /// Marks every Pending or Accepted participant of the given bookings
    /// as Cancelled. Does not save: the caller saves together with the
    /// booking status change, so both happen in one transaction.
    /// </summary>
    Task CancelParticipantsAsync(IReadOnlyCollection<int> bookingIds);


    // ----- Host and participant views -----

    Task<ServiceResult<BookingSessionDto>> GetSessionAsync(
        int bookingId,
        int currentUserId);

    Task<ServiceResult<List<InvitationDto>>> GetMyInvitationsAsync(
        int userId);


    // ----- Host actions -----

    Task<ServiceResult<BookingParticipantDto>> InvitePlayerAsync(
        int bookingId,
        int hostUserId,
        string email);

    Task<ServiceResult> RemoveParticipantAsync(
        int bookingId,
        int participantId,
        int hostUserId);


    // ----- Invited / joined player actions -----

    Task<ServiceResult> AcceptInvitationAsync(
        int participantId,
        int userId);

    Task<ServiceResult> DeclineInvitationAsync(
        int participantId,
        int userId);

    Task<ServiceResult> LeaveBookingAsync(
        int bookingId,
        int userId);
}
