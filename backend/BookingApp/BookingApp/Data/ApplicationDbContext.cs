using BookingApp.Models;
using Microsoft.EntityFrameworkCore;

namespace BookingApp.Data;

public class ApplicationDbContext : DbContext
{
    public ApplicationDbContext(
        DbContextOptions<ApplicationDbContext> options)
        : base(options)
    {
    }


    public DbSet<User> Users { get; set; } = null!;

    public DbSet<Venue> Venues { get; set; } = null!;

    public DbSet<Court> Courts { get; set; } = null!;

    public DbSet<Booking> Bookings { get; set; } = null!;

    public DbSet<OpeningHours> OpeningHours { get; set; } = null!;

    public DbSet<VenueClosure> VenueClosures { get; set; } = null!;

    public DbSet<BookingParticipant> BookingParticipants { get; set; } = null!;

    public DbSet<BookingSlot> BookingSlots { get; set; } = null!;



    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        base.OnModelCreating(modelBuilder);


        modelBuilder.Entity<Booking>()
            .HasOne(b => b.User)
            .WithMany()
            .HasForeignKey(b => b.UserId)
            .OnDelete(DeleteBehavior.NoAction);


        modelBuilder.Entity<Booking>()
            .HasOne(b => b.Court)
            .WithMany(c => c.Bookings)
            .HasForeignKey(b => b.CourtId)
            .OnDelete(DeleteBehavior.NoAction);


        // A booking's court/time slots (1 to 3 per booking).
        modelBuilder.Entity<BookingSlot>(entity =>
        {
            entity.HasOne(s => s.Booking)
                .WithMany(b => b.Slots)
                .HasForeignKey(s => s.BookingId)
                .OnDelete(DeleteBehavior.Cascade);

            // NoAction, like Booking.Court: a court with booking history
            // must not be deleted out from under its bookings.
            entity.HasOne(s => s.Court)
                .WithMany(c => c.BookingSlots)
                .HasForeignKey(s => s.CourtId)
                .OnDelete(DeleteBehavior.NoAction);

            // Speeds up "is this court already booked at this time?".
            entity.HasIndex(s => new { s.CourtId, s.StartTime });
        });

        modelBuilder.Entity<VenueClosure>()
            .HasIndex(c => new
            {
                c.VenueId,
                c.Date
            })
            .IsUnique();


        // Venue coordinates: decimal(9,6) fits -180.000000 to 180.000000.
        // Check constraints make the database itself reject impossible
        // values, in addition to the validation in the API.
        modelBuilder.Entity<Venue>(entity =>
        {
            entity.Property(v => v.Latitude).HasPrecision(9, 6);
            entity.Property(v => v.Longitude).HasPrecision(9, 6);

            entity.ToTable(table =>
            {
                table.HasCheckConstraint(
                    "CK_Venues_Latitude",
                    "[Latitude] IS NULL OR ([Latitude] >= -90 AND [Latitude] <= 90)");

                table.HasCheckConstraint(
                    "CK_Venues_Longitude",
                    "[Longitude] IS NULL OR ([Longitude] >= -180 AND [Longitude] <= 180)");
            });

            // Speeds up the "near me" bounding-box filter.
            entity.HasIndex(v => new { v.Latitude, v.Longitude });
        });


        // Booking concurrency token (MaxPlayers is always set in code).
        modelBuilder.Entity<Booking>()
            .Property(b => b.RowVersion)
            .IsRowVersion();


        // Booking participants (the host, invited and joined players).
        modelBuilder.Entity<BookingParticipant>(entity =>
        {
            entity.HasOne(p => p.Booking)
                .WithMany(b => b.Participants)
                .HasForeignKey(p => p.BookingId)
                .OnDelete(DeleteBehavior.Cascade);

            // NoAction: deleting a user must not silently erase
            // their booking history (matches Booking.User).
            entity.HasOne(p => p.User)
                .WithMany()
                .HasForeignKey(p => p.UserId)
                .OnDelete(DeleteBehavior.NoAction);

            // Store the enum as readable text, e.g. "Pending".
            entity.Property(p => p.Status)
                .HasConversion<string>()
                .HasMaxLength(20);

            // A player can appear at most once per booking,
            // even if two requests race each other.
            entity.HasIndex(p => new
                {
                    p.BookingId,
                    p.UserId
                })
                .IsUnique();

            // Speeds up "show me my pending invitations".
            entity.HasIndex(p => new
            {
                p.UserId,
                p.Status
            });
        });
    }
}