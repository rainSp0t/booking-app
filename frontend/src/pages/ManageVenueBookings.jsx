import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { getVenueById } from "../services/venueService";
import {
    cancelBookingByVenue,
    getVenueBookings
} from "../services/bookingService";
import { getErrorMessage } from "../services/invitationService";

import BookingSlotList from "../components/BookingSlotList";
function formatDate(dateString) {
    return new Date(dateString).toLocaleDateString(
        undefined,
        {
            weekday: "long",
            day: "numeric",
            month: "long",
            year: "numeric"
        }
    );
}

function formatTime(dateString) {
    return new Date(dateString).toLocaleTimeString(
        [],
        {
            hour: "2-digit",
            minute: "2-digit"
        }
    );
}

function BookingCard({ booking, onCancel, isCancelling }) {
    const isCancelled =
        booking.status === "Cancelled";

    // Owners can cancel bookings that haven't started yet.
    const canCancel =
        !isCancelled && new Date(booking.startTime) > new Date();

    return (
        <article
            className={`booking-card ${
                isCancelled
                    ? "booking-card-cancelled"
                    : ""
            }`}
        >
            <div className="booking-card-header">
                <div>
                    <h3>{booking.courtName}</h3>

                    <p>
                        {booking.venueName} · Booked by{" "}
                        {booking.hostName}
                    </p>
                </div>

                <span
                    className={`booking-status ${
                        isCancelled
                            ? "cancelled"
                            : "confirmed"
                    }`}
                >
                    {booking.status}
                </span>
            </div>

            <div className="booking-card-details three-columns">
                <div>
                    <span className="booking-detail-label">
                        Date
                    </span>

                    <span>
                        {formatDate(
                            booking.startTime
                        )}
                    </span>
                </div>

                <div>
                    <span className="booking-detail-label">
                        Time
                    </span>

                    <span>
                        {booking.slots?.length > 1
                            ? `${booking.slots.length} slots`
                            : <>
                                {formatTime(booking.startTime)}
                                {" – "}
                                {formatTime(booking.endTime)}
                            </>}
                    </span>
                </div>

                <div>
                    <span className="booking-detail-label">
                        Players
                    </span>

                    <span>
                        {booking.acceptedCount} / {booking.maxPlayers}
                    </span>
                </div>
            </div>

            {/* Bookings with several slots list each court and time. */}
            {booking.slots?.length > 1 && (
                <BookingSlotList slots={booking.slots} />
            )}

            {canCancel && (
                <div className="booking-card-actions">
                    <button
                        type="button"
                        onClick={() => onCancel(booking)}
                        disabled={isCancelling}
                    >
                        {isCancelling ? "Cancelling..." : "Cancel Booking"}
                    </button>
                </div>
            )}
        </article>
    );
}

export default function ManageVenueBookings() {
    const { id } = useParams();
    const navigate = useNavigate();

    const [venue, setVenue] = useState(null);
    const [bookings, setBookings] = useState([]);
    const [error, setError] = useState("");
    const [filter, setFilter] =
        useState("upcoming");

    useEffect(() => {
        async function loadData() {
            try {
                const [venueData, bookingData] =
                    await Promise.all([
                        getVenueById(id),
                        getVenueBookings(id)
                    ]);

                setVenue(venueData);
                setBookings(bookingData);
            } catch (error) {
                console.error(
                    "Failed to load venue bookings:",
                    error
                );

                setError(
                    "Failed to load venue bookings."
                );
            }
        }

        loadData();
    }, [id]);

    const [cancellingId, setCancellingId] = useState(null);
    const [actionError, setActionError] = useState("");
    const [notice, setNotice] = useState("");

    async function handleCancel(booking) {
        const players = booking.acceptedCount;

        const confirmed = window.confirm(
            `Cancel the ${formatTime(booking.startTime)} booking on ` +
            `${booking.courtName} (${formatDate(booking.startTime)})?\n\n` +
            `This cancels it for all ${players} ` +
            `player${players === 1 ? "" : "s"} in the session. ` +
            "It can't be undone."
        );

        if (!confirmed) {
            return;
        }

        setActionError("");
        setNotice("");
        setCancellingId(booking.id);

        try {
            await cancelBookingByVenue(booking.id);

            setBookings(await getVenueBookings(id));
            setNotice("Booking cancelled. It now appears under Cancelled.");
        } catch (error) {
            console.error("Failed to cancel booking:", error);

            setActionError(
                getErrorMessage(error, "Failed to cancel booking.")
            );
        } finally {
            setCancellingId(null);
        }
    }

    const now = new Date();

    const upcomingBookings = bookings.filter(
        (booking) =>
            booking.status === "Confirmed" &&
            new Date(booking.startTime) > now
    );

    const pastBookings = bookings.filter(
        (booking) =>
            booking.status === "Confirmed" &&
            new Date(booking.startTime) <= now
    );

    const cancelledBookings = bookings.filter(
        (booking) =>
            booking.status === "Cancelled"
    );

    const filteredBookings =
        filter === "upcoming"
            ? upcomingBookings
            : filter === "past"
                ? pastBookings
                : cancelledBookings;

    if (error) {
        return (
            <div className="management-page">
                <p className="error-message">
                    {error}
                </p>
            </div>
        );
    }

    if (!venue) {
        return (
            <div className="management-page">
                <p>Loading...</p>
            </div>
        );
    }

    return (
        <div className="management-page">
            <button
                type="button"
                className="back-button"
                onClick={() =>
                    navigate("/venue-owner")
                }
            >
                ← Back to My Venues
            </button>

            <header className="management-page-header">
                <h1>Manage Bookings</h1>
                <p>
                    View and manage bookings made at {venue.name}.
                </p>
            </header>

            {notice && (
                <p className="session-notice" role="status">
                    {notice}
                </p>
            )}

            {actionError && (
                <p className="form-error court-error" role="alert">
                    {actionError}
                </p>
            )}

            <div className="booking-filters">
                <button
                    type="button"
                    className={
                        filter === "upcoming"
                            ? "active"
                            : ""
                    }
                    onClick={() =>
                        setFilter("upcoming")
                    }
                >
                    Upcoming
                    <span>
                        {upcomingBookings.length}
                    </span>
                </button>

                <button
                    type="button"
                    className={
                        filter === "past"
                            ? "active"
                            : ""
                    }
                    onClick={() =>
                        setFilter("past")
                    }
                >
                    Past
                    <span>
                        {pastBookings.length}
                    </span>
                </button>

                <button
                    type="button"
                    className={
                        filter === "cancelled"
                            ? "active"
                            : ""
                    }
                    onClick={() =>
                        setFilter("cancelled")
                    }
                >
                    Cancelled
                    <span>
                        {cancelledBookings.length}
                    </span>
                </button>
            </div>

            <section className="management-section">
                <div className="management-section-header">
                    <div>
                        <h2>
                            {filter === "upcoming"
                                ? "Upcoming Bookings"
                                : filter === "past"
                                    ? "Past Bookings"
                                    : "Cancelled Bookings"}
                        </h2>

                        <p>
                            {filteredBookings.length === 1
                                ? "1 booking"
                                : `${filteredBookings.length} bookings`}
                        </p>
                    </div>
                </div>

                {filteredBookings.length === 0 ? (
                    <div className="management-empty">
                        <p>
                            {filter === "upcoming"
                                ? "There are no upcoming bookings."
                                : filter === "past"
                                    ? "There are no past bookings."
                                    : "There are no cancelled bookings."}
                        </p>
                    </div>
                ) : (
                    <div className="bookings-list">
                        {filteredBookings.map(
                            (booking) => (
                                <BookingCard
                                    key={booking.id}
                                    booking={booking}
                                    onCancel={handleCancel}
                                    isCancelling={
                                        cancellingId === booking.id
                                    }
                                />
                            )
                        )}
                    </div>
                )}
            </section>
        </div>
    );
}