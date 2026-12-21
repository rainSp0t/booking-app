using BookingApp.Models;

namespace BookingApp.Services;

/// <summary>
/// The numbers that control booking session sizes, kept in one place
/// so they are easy to find and change.
/// </summary>
public static class BookingSessionRules
{
    // Most court/time slots one booking can include.
    public const int MaxSlotsPerBooking = 3;

    // Maximum Accepted players (including the host) per court booked.
    public const int PlayersPerCourt = 4;

    // Maximum outstanding (Pending) invitations per court booked.
    // Invitations do not hold a slot (first come, first served),
    // so the host may invite more people than there are open slots,
    // but this cap prevents invitation spam.
    public const int MaxPendingInvitesPerCourt = 6;


    // Bookings store MaxPlayers rather than a court count,
    // so the court count is worked back out from it.
    public static int CourtCount(int maxPlayers) =>
        Math.Max(1, maxPlayers / PlayersPerCourt);

    public static int MaxPendingInvites(int maxPlayers) =>
        CourtCount(maxPlayers) * MaxPendingInvitesPerCourt;


    /// <summary>
    /// The largest number of different courts a booking uses at the same
    /// moment. Capacity is 4 players per court booked at the same time:
    ///   6pm on Courts 1 and 2           -> 2 (8 players)
    ///   6pm and 7pm on Court 1          -> 1 (4 players)
    ///   6pm on Courts 1 and 2, 7pm on 1 -> 2 (8 players)
    /// </summary>
    public static int MaxConcurrentCourts(IReadOnlyCollection<BookingSlot> slots)
    {
        if (slots.Count == 0)
        {
            return 1;
        }

        // For each slot, count the different courts booked during it.
        return slots.Max(slot => slots
            .Where(other =>
                other.StartTime < slot.EndTime &&
                other.EndTime > slot.StartTime)
            .Select(other => other.CourtId)
            .Distinct()
            .Count());
    }
}
