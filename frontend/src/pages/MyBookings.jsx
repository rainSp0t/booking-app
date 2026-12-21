import { useEffect, useState } from "react";
import { NavLink } from "react-router-dom";
import {
    getMyBookings,
    cancelBooking
} from "../services/bookingService";
import {
    getErrorMessage,
    leaveBooking
} from "../services/invitationService";

import BookingSlotList from "../components/BookingSlotList";
function formatDate(dateString) {
    return new Date(dateString).toLocaleDateString(undefined, {
        weekday: "long",
        day: "numeric",
        month: "long",
        year: "numeric"
    });
}

function formatTime(dateString) {
    return new Date(dateString).toLocaleTimeString([], {
        hour: "2-digit",
        minute: "2-digit"
    });
}

function BookingCard({
    booking,
    onCancel,
    onLeave,
    busyId,
    isUpcoming
}) {
    const isCancelled = booking.status === "Cancelled";
    const isBusy = busyId === booking.id;
    const canChange = isUpcoming && booking.status === "Confirmed";

    return (
        <article
            className={`booking-card ${
                isCancelled ? "booking-card-cancelled" : ""
            }`}
        >
            <div className="booking-card-header">
                <div>
                    <h3>{booking.venueName}</h3>
                    <p>
                        {booking.courtName} ·{" "}
                        {booking.isHost
                            ? "Hosted by you"
                            : `Hosted by ${booking.hostName}`}
                    </p>
                </div>

                <div className="booking-card-badges">
                    <span
                        className={`role-badge ${
                            booking.isHost ? "host" : "guest"
                        }`}
                    >
                        {booking.isHost ? "Host" : "Guest"}
                    </span>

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
            </div>

            <div className="booking-card-details three-columns">
                <div>
                    <span className="booking-detail-label">
                        Date
                    </span>

                    <span>
                        {formatDate(booking.startTime)}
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

            <div className="booking-card-actions invitation-actions">
                <NavLink to={`/bookings/${booking.id}`}>
                    {booking.isHost && canChange
                        ? "View & invite players"
                        : "View session"}
                </NavLink>

                {canChange && booking.isHost && (
                    <button
                        type="button"
                        onClick={() => onCancel(booking)}
                        disabled={isBusy}
                    >
                        {isBusy ? "Cancelling..." : "Cancel Booking"}
                    </button>
                )}

                {canChange && !booking.isHost && (
                    <button
                        type="button"
                        onClick={() => onLeave(booking)}
                        disabled={isBusy}
                    >
                        {isBusy ? "Leaving..." : "Leave session"}
                    </button>
                )}
            </div>
        </article>
    );
}

export default function MyBookings() {
    const [bookings, setBookings] = useState([]);
    const [error, setError] = useState("");
    const [busyId, setBusyId] = useState(null);
    const [filter, setFilter] = useState("upcoming");

    useEffect(() => {
        async function loadBookings() {
            try {
                const data = await getMyBookings();

                setBookings(data);
            } catch (error) {
                console.error(
                    "Failed to load bookings:",
                    error
                );

                setError("Failed to load bookings.");
            }
        }

        loadBookings();
    }, []);

    /*
     * Runs a change to one booking, then reloads the list.
     */
    async function runBookingAction(booking, action, fallbackError) {
        setError("");
        setBusyId(booking.id);

        try {
            await action();

            const updatedBookings =
                await getMyBookings();

            setBookings(updatedBookings);
        } catch (error) {
            console.error(fallbackError, error);

            setError(getErrorMessage(error, fallbackError));
        } finally {
            setBusyId(null);
        }
    }

    function handleCancel(booking) {
        // Cancelling affects everyone in the session, so warn the host.
        const otherPlayers = booking.acceptedCount - 1;

        if (
            otherPlayers > 0 &&
            !window.confirm(
                `Cancel this booking? The ${otherPlayers} other ` +
                `player${otherPlayers === 1 ? "" : "s"} in this ` +
                "session will lose their place too."
            )
        ) {
            return;
        }

        runBookingAction(
            booking,
            () => cancelBooking(booking.id),
            "Failed to cancel booking."
        );
    }

    function handleLeave(booking) {
        if (
            !window.confirm(
                "Leave this session? Your slot will be given up."
            )
        ) {
            return;
        }

        runBookingAction(
            booking,
            () => leaveBooking(booking.id),
            "Failed to leave the session."
        );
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
        (booking) => booking.status === "Cancelled"
    );

    const filteredBookings =
        filter === "upcoming"
            ? upcomingBookings
            : filter === "past"
                ? pastBookings
                : cancelledBookings;

    function renderBookings(bookings, emptyMessage) {
        if (bookings.length === 0) {
            return (
                <p className="booking-empty">
                    {emptyMessage}
                </p>
            );
        }

        return (
            <div className="bookings-list">
                {bookings.map((booking) => (
                    <BookingCard
                        key={booking.id}
                        booking={booking}
                        onCancel={handleCancel}
                        onLeave={handleLeave}
                        busyId={busyId}
                        isUpcoming={filter === "upcoming"}
                    />
                ))}
            </div>
        );
    }

    if (error && bookings.length === 0) {
        return (
            <div className="my-bookings-page">
                <h1>My Bookings</h1>
                <p className="error-message">{error}</p>
            </div>
        );
    }

    return (
        <div className="my-bookings-page">
            <header className="page-header">
                <h1>My Bookings</h1>
                <p>
                    View and manage your court bookings and the
                    sessions you&apos;ve joined.
                </p>
            </header>

            {error && (
                <p className="error-message">
                    {error}
                </p>
            )}

            <div className="booking-filters">
                <button
                    type="button"
                    className={
                        filter === "upcoming" ? "active" : ""
                    }
                    onClick={() => setFilter("upcoming")}
                >
                    Upcoming
                    <span>{upcomingBookings.length}</span>
                </button>

                <button
                    type="button"
                    className={
                        filter === "past" ? "active" : ""
                    }
                    onClick={() => setFilter("past")}
                >
                    Past
                    <span>{pastBookings.length}</span>
                </button>

                <button
                    type="button"
                    className={
                        filter === "cancelled" ? "active" : ""
                    }
                    onClick={() => setFilter("cancelled")}
                >
                    Cancelled
                    <span>{cancelledBookings.length}</span>
                </button>
            </div>

            <section className="booking-section">
                <div className="booking-section-header">
                    <h2>
                        {filter === "upcoming"
                            ? "Upcoming Bookings"
                            : filter === "past"
                                ? "Past Bookings"
                                : "Cancelled Bookings"}
                    </h2>

                    <span>{filteredBookings.length}</span>
                </div>

                {renderBookings(
                    filteredBookings,
                    filter === "upcoming"
                        ? "You don't have any upcoming bookings."
                        : filter === "past"
                            ? "You don't have any past bookings."
                            : "You don't have any cancelled bookings."
                )}
            </section>
        </div>
    );
}