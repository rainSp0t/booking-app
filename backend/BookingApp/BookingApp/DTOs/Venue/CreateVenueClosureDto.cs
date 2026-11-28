namespace BookingApp.DTOs.Venue
{
    public class CreateVenueClosureDto
    {
        public int VenueId { get; set; }

        public DateTime Date { get; set; }

        public string? Reason { get; set; }

        public bool CancelAffectedBookings { get; set; }
    }
}
