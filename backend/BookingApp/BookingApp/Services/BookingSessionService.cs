using BookingApp.Data;
using BookingApp.DTOs.Booking;
using BookingApp.DTOs.BookingSession;
using BookingApp.Models;
using Microsoft.Data.SqlClient;
using Microsoft.EntityFrameworkCore;

namespace BookingApp.Services;

public class BookingSessionService : IBookingSessionService
{
    // Booking.Status value used by the existing booking code.
    private const string BookingCancelled = "Cancelled";

    // How many times a change is attempted when another request
    // changed the same booking at the same moment.
    private const int MaxAttempts = 3;

    private static readonly ServiceError ConcurrencyConflict =
        ServiceError.Conflict(
            "This session was changed by someone else at the same time. " +
            "Please refresh and try again.");


    private readonly ApplicationDbContext _context;

    public BookingSessionService(ApplicationDbContext context)
    {
        _context = context;
    }


    // =================================================================
    // Used by other booking code
    // =================================================================

    public void InitialiseSession(Booking booking, int courtCount = 1)
    {
        var now = DateTime.UtcNow;

        booking.MaxPlayers =
            BookingSessionRules.PlayersPerCourt * Math.Max(1, courtCount);

        // The creator automatically occupies the first slot.
        booking.Participants.Add(new BookingParticipant
        {
            UserId = booking.UserId,
            Status = BookingParticipantStatus.Accepted,
            InvitedAt = now,
            RespondedAt = now
        });
    }


    public async Task CancelParticipantsAsync(
        IReadOnlyCollection<int> bookingIds)
    {
        if (bookingIds.Count == 0)
        {
            return;
        }

        var participants = await _context.BookingParticipants
            .Where(p =>
                bookingIds.Contains(p.BookingId) &&
                (p.Status == BookingParticipantStatus.Pending ||
                 p.Status == BookingParticipantStatus.Accepted)
            )
            .ToListAsync();

        foreach (var participant in participants)
        {
            participant.Status = BookingParticipantStatus.Cancelled;
        }

        // No SaveChanges here: the caller saves this together with
        // the booking's own status change.
    }


    // =================================================================
    // Views
    // =================================================================

    public async Task<ServiceResult<BookingSessionDto>> GetSessionAsync(
        int bookingId,
        int currentUserId)
    {
        var booking = await _context.Bookings
            .AsNoTracking()
            .Include(b => b.Court)
                .ThenInclude(c => c!.Venue)
            .Include(b => b.Slots)
                .ThenInclude(slot => slot.Court)
            .Include(b => b.Participants)
                .ThenInclude(p => p.User)
            .FirstOrDefaultAsync(b => b.Id == bookingId);

        if (booking == null)
        {
            return ServiceError.NotFound("Booking not found.");
        }

        var isHost = booking.UserId == currentUserId;

        if (!isHost)
        {
            // Invited, joined, or cancelled-with-the-booking players
            // may view the session. Anyone else may not.
            var canView = booking.Participants.Any(p =>
                p.UserId == currentUserId &&
                (p.Status == BookingParticipantStatus.Pending ||
                 p.Status == BookingParticipantStatus.Accepted ||
                 p.Status == BookingParticipantStatus.Cancelled)
            );

            if (!canView)
            {
                return ServiceError.Forbidden(
                    "You are not part of this booking.");
            }
        }

        // The host sees everyone (including declined/removed players).
        // Other players only see who is in or invited, plus themselves.
        var visibleParticipants = isHost
            ? booking.Participants
            : booking.Participants
                .Where(p =>
                    p.Status == BookingParticipantStatus.Accepted ||
                    p.Status == BookingParticipantStatus.Pending ||
                    p.UserId == currentUserId)
                .ToList();

        var myParticipant = booking.Participants
            .FirstOrDefault(p => p.UserId == currentUserId);

        var slots = booking.Slots
            .OrderBy(slot => slot.StartTime)
            .ThenBy(slot => slot.Court?.Name)
            .Select(slot => new BookingSlotDto
            {
                CourtId = slot.CourtId,
                CourtName = slot.Court?.Name ?? string.Empty,
                StartTime = slot.StartTime,
                EndTime = slot.EndTime
            })
            .ToList();

        return new BookingSessionDto
        {
            BookingId = booking.Id,
            VenueId = booking.Court?.VenueId ?? 0,
            VenueName = booking.Court?.Venue?.Name ?? string.Empty,
            CourtName = SummariseCourtNames(slots),
            Slots = slots,
            StartTime = booking.StartTime,
            EndTime = booking.EndTime,
            Status = booking.Status,
            MaxPlayers = booking.MaxPlayers,
            AcceptedCount = CountWithStatus(
                booking, BookingParticipantStatus.Accepted),
            PendingCount = CountWithStatus(
                booking, BookingParticipantStatus.Pending),
            MaxPendingInvites =
                BookingSessionRules.MaxPendingInvites(booking.MaxPlayers),
            IsHost = isHost,
            MyParticipantId = myParticipant?.Id,
            MyStatus = myParticipant?.Status.ToString(),
            Participants = visibleParticipants
                .OrderBy(p => DisplayOrder(p, booking))
                .ThenBy(p => p.InvitedAt)
                .Select(p => ToParticipantDto(p, booking, includeEmail: isHost))
                .ToList()
        };
    }


    public async Task<ServiceResult<List<InvitationDto>>> GetMyInvitationsAsync(
        int userId)
    {
        var now = DateTime.Now;

        var invitations = await _context.BookingParticipants
            .Where(p =>
                p.UserId == userId &&
                p.Status == BookingParticipantStatus.Pending &&
                p.Booking!.Status != BookingCancelled &&
                p.Booking.StartTime > now
            )
            .OrderBy(p => p.Booking!.StartTime)
            .Select(p => new InvitationDto
            {
                Id = p.Id,
                BookingId = p.BookingId,
                VenueName = p.Booking!.Court!.Venue!.Name,
                CourtName = p.Booking.Court.Name,
                Slots = p.Booking.Slots
                    .OrderBy(slot => slot.StartTime)
                    .ThenBy(slot => slot.Court!.Name)
                    .Select(slot => new BookingSlotDto
                    {
                        CourtId = slot.CourtId,
                        CourtName = slot.Court!.Name,
                        StartTime = slot.StartTime,
                        EndTime = slot.EndTime
                    })
                    .ToList(),
                StartTime = p.Booking.StartTime,
                EndTime = p.Booking.EndTime,
                HostName =
                    p.Booking.User!.FirstName + " " + p.Booking.User.LastName,
                AcceptedCount = p.Booking.Participants.Count(x =>
                    x.Status == BookingParticipantStatus.Accepted),
                MaxPlayers = p.Booking.MaxPlayers,
                InvitedAt = p.InvitedAt
            })
            .ToListAsync();

        foreach (var invitation in invitations.Where(i => i.Slots.Count > 0))
        {
            invitation.CourtName = SummariseCourtNames(invitation.Slots);
        }

        return invitations;
    }


    // =================================================================
    // Host actions
    // =================================================================

    public Task<ServiceResult<BookingParticipantDto>> InvitePlayerAsync(
        int bookingId,
        int hostUserId,
        string email)
    {
        return RunWithRetryAsync<ServiceResult<BookingParticipantDto>>(
            () => TryInvitePlayerAsync(bookingId, hostUserId, email),
            ConcurrencyConflict);
    }

    private async Task<ServiceResult<BookingParticipantDto>> TryInvitePlayerAsync(
        int bookingId,
        int hostUserId,
        string email)
    {
        var normalisedEmail = email?.Trim() ?? string.Empty;

        if (normalisedEmail.Length == 0)
        {
            return ServiceError.Validation("Please enter an email address.");
        }

        var booking = await LoadBookingForUpdateAsync(bookingId);

        if (booking == null)
        {
            return ServiceError.NotFound("Booking not found.");
        }

        if (booking.UserId != hostUserId)
        {
            return ServiceError.Forbidden(
                "Only the booking's host can invite players.");
        }

        var bookingError = CheckBookingIsOpen(booking);

        if (bookingError != null)
        {
            return bookingError;
        }

        // Any registered BookingApp user can be invited.
        var invitee = await _context.Users
            .FirstOrDefaultAsync(u => u.Email == normalisedEmail);

        if (invitee == null)
        {
            return ServiceError.NotFound(
                "No BookingApp account uses that email address.");
        }

        if (invitee.Id == hostUserId)
        {
            return ServiceError.Validation(
                "You are already in this booking as the host.");
        }

        var existing = booking.Participants
            .FirstOrDefault(p => p.UserId == invitee.Id);

        if (existing?.Status == BookingParticipantStatus.Accepted)
        {
            return ServiceError.Validation(
                "This player has already joined the session.");
        }

        if (existing?.Status == BookingParticipantStatus.Pending)
        {
            return ServiceError.Validation(
                "This player has already been invited.");
        }

        // Inviting into a full session makes no sense.
        if (CountWithStatus(booking, BookingParticipantStatus.Accepted)
            >= booking.MaxPlayers)
        {
            return ServiceError.Conflict("This session is full.");
        }

        var maxPending =
            BookingSessionRules.MaxPendingInvites(booking.MaxPlayers);

        if (CountWithStatus(booking, BookingParticipantStatus.Pending)
            >= maxPending)
        {
            return ServiceError.Validation(
                $"A booking can have at most {maxPending} pending invitations.");
        }

        // Re-inviting someone who declined, left or was removed reuses
        // their existing row (the unique BookingId + UserId index
        // forbids a second row for the same player).
        if (existing == null)
        {
            existing = new BookingParticipant
            {
                BookingId = booking.Id,
                UserId = invitee.Id,
                User = invitee
            };

            _context.BookingParticipants.Add(existing);
        }

        existing.Status = BookingParticipantStatus.Pending;
        existing.InvitedAt = DateTime.UtcNow;
        existing.RespondedAt = null;

        MarkSessionChanged(booking);

        await _context.SaveChangesAsync();

        return ToParticipantDto(existing, booking, includeEmail: true);
    }


    public Task<ServiceResult> RemoveParticipantAsync(
        int bookingId,
        int participantId,
        int hostUserId)
    {
        return RunWithRetryAsync<ServiceResult>(
            () => TryRemoveParticipantAsync(
                bookingId, participantId, hostUserId),
            ConcurrencyConflict);
    }

    private async Task<ServiceResult> TryRemoveParticipantAsync(
        int bookingId,
        int participantId,
        int hostUserId)
    {
        var booking = await LoadBookingForUpdateAsync(bookingId);

        if (booking == null)
        {
            return ServiceError.NotFound("Booking not found.");
        }

        if (booking.UserId != hostUserId)
        {
            return ServiceError.Forbidden(
                "Only the booking's host can remove players.");
        }

        var bookingError = CheckBookingIsOpen(booking);

        if (bookingError != null)
        {
            return bookingError;
        }

        var participant = booking.Participants
            .FirstOrDefault(p => p.Id == participantId);

        if (participant == null)
        {
            return ServiceError.NotFound(
                "Player not found in this booking.");
        }

        if (participant.UserId == booking.UserId)
        {
            return ServiceError.Validation(
                "The host can't be removed. Cancel the booking instead.");
        }

        if (participant.Status != BookingParticipantStatus.Pending &&
            participant.Status != BookingParticipantStatus.Accepted)
        {
            return ServiceError.Validation(
                "This player is no longer in the session.");
        }

        // Covers both cancelling a pending invitation and
        // removing a player who had joined.
        participant.Status = BookingParticipantStatus.Revoked;

        MarkSessionChanged(booking);

        await _context.SaveChangesAsync();

        return ServiceResult.Success();
    }


    // =================================================================
    // Invited / joined player actions
    // =================================================================

    public Task<ServiceResult> AcceptInvitationAsync(
        int participantId,
        int userId)
    {
        return RunWithRetryAsync<ServiceResult>(
            () => TryRespondToInvitationAsync(
                participantId, userId, accept: true),
            ConcurrencyConflict);
    }

    public Task<ServiceResult> DeclineInvitationAsync(
        int participantId,
        int userId)
    {
        return RunWithRetryAsync<ServiceResult>(
            () => TryRespondToInvitationAsync(
                participantId, userId, accept: false),
            ConcurrencyConflict);
    }

    private async Task<ServiceResult> TryRespondToInvitationAsync(
        int participantId,
        int userId,
        bool accept)
    {
        // Find which booking the invitation belongs to. AsNoTracking:
        // this copy is only used for its BookingId and owner; the
        // up-to-date row is loaded together with the booking below.
        var invitation = await _context.BookingParticipants
            .AsNoTracking()
            .FirstOrDefaultAsync(p => p.Id == participantId);

        // Someone else's invitation is reported as "not found" so the
        // API doesn't reveal which invitations exist.
        if (invitation == null || invitation.UserId != userId)
        {
            return ServiceError.NotFound("Invitation not found.");
        }

        var booking = await LoadBookingForUpdateAsync(invitation.BookingId);

        var participant = booking?.Participants
            .FirstOrDefault(p => p.Id == participantId);

        if (booking == null || participant == null)
        {
            return ServiceError.NotFound("Invitation not found.");
        }

        if (participant.Status != BookingParticipantStatus.Pending)
        {
            return ServiceError.Validation(
                "This invitation is no longer pending.");
        }

        if (accept)
        {
            var bookingError = CheckBookingIsOpen(booking);

            if (bookingError != null)
            {
                return bookingError;
            }

            // First come, first served: the invitation stays Pending
            // so it can still be accepted if a slot frees up later.
            if (CountWithStatus(booking, BookingParticipantStatus.Accepted)
                >= booking.MaxPlayers)
            {
                return ServiceError.Conflict(
                    "Sorry, this session is full. Your invitation stays " +
                    "open in case a slot frees up.");
            }
        }

        participant.Status = accept
            ? BookingParticipantStatus.Accepted
            : BookingParticipantStatus.Declined;

        participant.RespondedAt = DateTime.UtcNow;

        MarkSessionChanged(booking);

        await _context.SaveChangesAsync();

        return ServiceResult.Success();
    }


    public Task<ServiceResult> LeaveBookingAsync(
        int bookingId,
        int userId)
    {
        return RunWithRetryAsync<ServiceResult>(
            () => TryLeaveBookingAsync(bookingId, userId),
            ConcurrencyConflict);
    }

    private async Task<ServiceResult> TryLeaveBookingAsync(
        int bookingId,
        int userId)
    {
        var booking = await LoadBookingForUpdateAsync(bookingId);

        if (booking == null)
        {
            return ServiceError.NotFound("Booking not found.");
        }

        if (booking.UserId == userId)
        {
            return ServiceError.Validation(
                "As the host you can't leave your own booking. " +
                "Cancel the booking instead.");
        }

        var participant = booking.Participants
            .FirstOrDefault(p => p.UserId == userId);

        if (participant == null)
        {
            return ServiceError.Forbidden(
                "You are not part of this booking.");
        }

        if (participant.Status != BookingParticipantStatus.Accepted)
        {
            return ServiceError.Validation(
                "You are not currently in this session.");
        }

        var bookingError = CheckBookingIsOpen(booking);

        if (bookingError != null)
        {
            return bookingError;
        }

        participant.Status = BookingParticipantStatus.Withdrawn;
        participant.RespondedAt = DateTime.UtcNow;

        MarkSessionChanged(booking);

        await _context.SaveChangesAsync();

        return ServiceResult.Success();
    }


    // =================================================================
    // Helpers
    // =================================================================

    /// <summary>
    /// Loads a booking (tracked, so it can be changed) and its participants.
    /// </summary>
    private async Task<Booking?> LoadBookingForUpdateAsync(int bookingId)
    {
        // Read the booking FIRST, then its participants in a second query.
        // If another request changes the session after we read the
        // booking, the RowVersion we hold is out of date and our save is
        // rejected. Reading in this order means we can never pair an
        // up-to-date RowVersion with out-of-date participant data.
        var booking = await _context.Bookings
            .FirstOrDefaultAsync(b => b.Id == bookingId);

        if (booking == null)
        {
            return null;
        }

        // Loading tracked participants automatically fills in
        // booking.Participants.
        await _context.BookingParticipants
            .Include(p => p.User)
            .Where(p => p.BookingId == bookingId)
            .LoadAsync();

        return booking;
    }


    /// <summary>
    /// Every change to who is in a session also "touches" the booking row.
    /// EF Core then saves with
    ///   UPDATE Bookings ... WHERE Id = @id AND RowVersion = @versionWeRead
    /// If another request changed the session since we read it, no row
    /// matches, EF Core throws DbUpdateConcurrencyException and nothing
    /// from this request is saved.
    /// </summary>
    private void MarkSessionChanged(Booking booking)
    {
        // MaxPlayers is re-saved with its current value;
        // what matters is the RowVersion check that comes with it.
        _context.Entry(booking)
            .Property(b => b.MaxPlayers)
            .IsModified = true;
    }


    /// <summary>
    /// Runs a change, retrying it from scratch if another request changed
    /// the same booking at the same moment. If it still collides after
    /// MaxAttempts, returns conflictResult (a 409 for the user).
    /// </summary>
    private async Task<TResult> RunWithRetryAsync<TResult>(
        Func<Task<TResult>> attempt,
        TResult conflictResult)
    {
        for (var attemptNumber = 1; ; attemptNumber++)
        {
            try
            {
                return await attempt();
            }
            catch (DbUpdateException ex) when (IsRaceCondition(ex))
            {
                // Forget everything loaded during the failed attempt so
                // the next attempt reads fresh data from the database.
                _context.ChangeTracker.Clear();

                if (attemptNumber >= MaxAttempts)
                {
                    return conflictResult;
                }
            }
        }
    }

    private static bool IsRaceCondition(DbUpdateException ex)
    {
        // Concurrency: the booking's RowVersion changed under us.
        // 2601 / 2627: SQL Server unique index violation, e.g. two
        // requests inviting the same player at the same instant.
        return ex is DbUpdateConcurrencyException ||
               ex.InnerException is SqlException { Number: 2601 or 2627 };
    }


    private static ServiceError? CheckBookingIsOpen(Booking booking)
    {
        if (booking.Status == BookingCancelled)
        {
            return ServiceError.Validation("This booking has been cancelled.");
        }

        if (HasStarted(booking))
        {
            return ServiceError.Validation("This booking has already started.");
        }

        return null;
    }

    // Booking times are stored in the venue's local time and the existing
    // CreateBooking code compares them with DateTime.Now, so the same
    // comparison is used here for consistency.
    private static bool HasStarted(Booking booking) =>
        booking.StartTime <= DateTime.Now;

    private static int CountWithStatus(
        Booking booking,
        BookingParticipantStatus status) =>
        booking.Participants.Count(p => p.Status == status);

    // Host first, then joined players, then pending, then everyone else.
    private static int DisplayOrder(BookingParticipant p, Booking booking)
    {
        if (p.UserId == booking.UserId)
        {
            return 0;
        }

        return p.Status switch
        {
            BookingParticipantStatus.Accepted => 1,
            BookingParticipantStatus.Pending => 2,
            _ => 3
        };
    }

    private static BookingParticipantDto ToParticipantDto(
        BookingParticipant participant,
        Booking booking,
        bool includeEmail)
    {
        return new BookingParticipantDto
        {
            Id = participant.Id,
            UserId = participant.UserId,
            FirstName = participant.User?.FirstName ?? string.Empty,
            LastName = participant.User?.LastName ?? string.Empty,
            Email = includeEmail ? participant.User?.Email : null,
            Status = participant.Status.ToString(),
            IsHost = participant.UserId == booking.UserId,
            InvitedAt = participant.InvitedAt,
            RespondedAt = participant.RespondedAt
        };
    }

    // "Court 1" or "Court 1, Court 2" from a booking's slots.
    private static string SummariseCourtNames(List<BookingSlotDto> slots) =>
        string.Join(", ", slots.Select(slot => slot.CourtName).Distinct());
}
