namespace BookingApp.DTOs.Court;

public class UpdateCourtStatusDto
{
    public bool IsActive { get; set; }

    // When deactivating a court that has upcoming bookings: false asks
    // first (the API replies 409 with the number of bookings), true
    // cancels those bookings. Same pattern as venue closures.
    public bool CancelAffectedBookings { get; set; }
}
