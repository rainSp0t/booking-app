namespace BookingApp.Services;

/// <summary>
/// The numbers that control booking session sizes, kept in one place
/// so they are easy to find and change.
/// </summary>
public static class BookingSessionRules
{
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
}
