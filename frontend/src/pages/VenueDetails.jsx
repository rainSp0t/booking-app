import { useEffect, useState } from "react";
import {
    useLocation,
    useNavigate,
    useParams
} from "react-router-dom";
import {
    getVenueById,
    getCourtAvailability,
    getPublicVenueClosures
} from "../services/venueService";
import BookingCalendar from "../components/BookingCalendar";

function getTodayString() {
    const today = new Date();

    const year = today.getFullYear();
    const month = String(
        today.getMonth() + 1
    ).padStart(2, "0");
    const day = String(
        today.getDate()
    ).padStart(2, "0");

    return `${year}-${month}-${day}`;
}

function getDateStatus(
    dateString,
    openingHours,
    venueClosures
) {
    const closureExists =
        venueClosures.some(
            (closure) =>
                String(
                    closure.date
                ).slice(0, 10) ===
                dateString
        );

    if (closureExists) {
        return "closed";
    }

    const date = new Date(
        `${dateString}T00:00:00`
    );

    const hours =
        openingHours.find(
            (item) =>
                Number(
                    item.dayOfWeek
                ) === date.getDay()
        );

    if (!hours) {
        return "unconfigured";
    }

    if (hours.isClosed) {
        return "closed";
    }

    return "available";
}

export default function VenueDetails() {
    const { id } = useParams();

    const [venue, setVenue] =
        useState(null);

    const [venueClosures, setVenueClosures] =
        useState([]);

    const [error, setError] =
        useState("");

    const [selectedDate, setSelectedDate] =
        useState(
            getTodayString()
        );

    const [
        availabilityByCourt,
        setAvailabilityByCourt
    ] = useState({});

    const [selectedSlot, setSelectedSlot] =
        useState(null);

    const [bookingError, setBookingError] =
        useState("");

    const [bookingSuccess, setBookingSuccess] =
        useState("");

    const [
        isLoadingAvailability,
        setIsLoadingAvailability
    ] = useState(false);

    const navigate =
        useNavigate();

    const location =
        useLocation();

    useEffect(() => {
        async function loadVenue() {
            try {
                const [
                    venueData,
                    closureData
                ] = await Promise.all([
                    getVenueById(id),
                    getPublicVenueClosures(id)
                ]);

                setVenue(
                    venueData
                );

                setVenueClosures(
                    closureData
                );
            } catch (error) {
                console.error(
                    "Failed to load venue:",
                    error
                );

                setError(
                    "Failed to load venue."
                );
            }
        }

        loadVenue();
    }, [id]);

    useEffect(() => {
        if (
            location.state?.bookingSuccess
        ) {
            setBookingSuccess(
                "Booking created successfully."
            );

            window.history.replaceState(
                {},
                document.title,
                window.location.pathname
            );
        }
    }, [location.state]);

    useEffect(() => {
        async function loadAvailability() {
            if (
                !venue ||
                !selectedDate
            ) {
                setAvailabilityByCourt(
                    {}
                );

                return;
            }

            const dateStatus =
                getDateStatus(
                    selectedDate,
                    venue.openingHours,
                    venueClosures
                );

            /*
             * Don't make availability requests
             * when the entire venue is unavailable.
             */
            if (
                dateStatus !==
                "available"
            ) {
                setAvailabilityByCourt(
                    {}
                );

                setSelectedSlot(
                    null
                );

                setIsLoadingAvailability(
                    false
                );

                return;
            }

            const activeCourts =
                venue.courts.filter(
                    (court) =>
                        court.isActive !==
                        false
                );

            if (
                activeCourts.length ===
                0
            ) {
                setAvailabilityByCourt(
                    {}
                );

                setIsLoadingAvailability(
                    false
                );

                return;
            }

            setIsLoadingAvailability(
                true
            );

            setAvailabilityByCourt(
                {}
            );

            setSelectedSlot(
                null
            );

            setBookingError("");

            try {
                const results =
                    await Promise.all(
                        activeCourts.map(
                            async (
                                court
                            ) => {
                                try {
                                    const data =
                                        await getCourtAvailability(
                                            court.id,
                                            selectedDate
                                        );

                                    const now =
                                        new Date();

                                    const visibleAvailability =
                                        data.filter(
                                            (
                                                slot
                                            ) => {
                                                const startTime =
                                                    new Date(
                                                        slot.startTime
                                                    );

                                                return (
                                                    startTime >
                                                    now
                                                );
                                            }
                                        );

                                    return {
                                        courtId:
                                            court.id,
                                        availability:
                                            visibleAvailability
                                    };
                                } catch (
                                    error
                                ) {
                                    console.error(
                                        `Failed to load availability for court ${court.id}:`,
                                        error
                                    );

                                    return {
                                        courtId:
                                            court.id,
                                        availability:
                                            []
                                    };
                                }
                            }
                        )
                    );

                const availabilityMap =
                    {};

                results.forEach(
                    ({
                        courtId,
                        availability
                    }) => {
                        availabilityMap[
                            courtId
                        ] =
                            availability;
                    }
                );

                setAvailabilityByCourt(
                    availabilityMap
                );
            } finally {
                setIsLoadingAvailability(
                    false
                );
            }
        }

        loadAvailability();
    }, [
        venue,
        venueClosures,
        selectedDate
    ]);

    useEffect(() => {
        if (!bookingSuccess) {
            return;
        }

        const timer =
            setTimeout(() => {
                setBookingSuccess(
                    ""
                );
            }, 4000);

        return () =>
            clearTimeout(timer);
    }, [
        bookingSuccess
    ]);

    if (error) {
        return <p>{error}</p>;
    }

    if (!venue) {
        return <p>Loading...</p>;
    }

    const orderedOpeningHours =
        [...venue.openingHours].sort(
            (a, b) => {
                const dayA =
                    a.dayOfWeek ===
                    0
                        ? 7
                        : a.dayOfWeek;

                const dayB =
                    b.dayOfWeek ===
                    0
                        ? 7
                        : b.dayOfWeek;

                return (
                    dayA - dayB
                );
            }
        );

    return (
        <div className="venue-details-page">
            <button
                type="button"
                className="back-button"
                onClick={() =>
                    navigate("/")
                }
            >
                ← Back to venues
            </button>

            <header className="venue-details-header">
                <h1>
                    {venue.name}
                </h1>

                <p className="venue-details-description">
                    {venue.description}
                </p>

                <p className="venue-details-address">
                    {venue.address}
                </p>

                <p className="venue-details-contact">
                    {venue.contactNumber}
                </p>
            </header>

            <section className="venue-section booking-section">
                <h2>
                    Book a Court
                </h2>

                <BookingCalendar
                    openingHours={
                        venue.openingHours
                    }
                    courts={
                        venue.courts
                    }
                    venueClosures={
                        venueClosures
                    }
                    selectedDate={
                        selectedDate
                    }
                    onDateSelect={(
                        date
                    ) => {
                        setSelectedDate(
                            date
                        );

                        setSelectedSlot(
                            null
                        );

                        setBookingError(
                            ""
                        );
                    }}
                    availabilityByCourt={
                        availabilityByCourt
                    }
                    selectedSlot={
                        selectedSlot
                    }
                    onSlotSelect={(
                        slot
                    ) => {
                        setSelectedSlot(
                            slot
                        );

                        setBookingError(
                            ""
                        );
                    }}
                    isLoading={
                        isLoadingAvailability
                    }
                />

                {selectedSlot && (
                    <div className="booking-summary">
                        <h3>
                            Selected Booking
                        </h3>

                        <p>
                            <strong>
                                Court:
                            </strong>{" "}
                            {
                                selectedSlot.courtName
                            }
                        </p>

                        <p>
                            <strong>
                                Date:
                            </strong>{" "}
                            {new Date(
                                selectedSlot.startTime
                            ).toLocaleDateString(
                                undefined,
                                {
                                    weekday:
                                        "long",
                                    day: "numeric",
                                    month:
                                        "long",
                                    year:
                                        "numeric"
                                }
                            )}
                        </p>

                        <p>
                            <strong>
                                Time:
                            </strong>{" "}
                            {new Date(
                                selectedSlot.startTime
                            ).toLocaleTimeString(
                                [],
                                {
                                    hour:
                                        "numeric",
                                    minute:
                                        "2-digit"
                                }
                            )}
                            {" - "}
                            {new Date(
                                selectedSlot.endTime
                            ).toLocaleTimeString(
                                [],
                                {
                                    hour:
                                        "numeric",
                                    minute:
                                        "2-digit"
                                }
                            )}
                        </p>

                        <button
                            type="button"
                            className="primary-button"
                            onClick={() =>
                                navigate(
                                    "/payment",
                                    {
                                        state: {
                                            venueId:
                                                venue.id,
                                            venueName:
                                                venue.name,
                                            courtId:
                                                selectedSlot.courtId,
                                            courtName:
                                                selectedSlot.courtName,
                                            startTime:
                                                selectedSlot.startTime,
                                            endTime:
                                                selectedSlot.endTime
                                        }
                                    }
                                )
                            }
                        >
                            Continue to Payment
                        </button>
                    </div>
                )}

                {bookingError && (
                    <p className="error-message">
                        {
                            bookingError
                        }
                    </p>
                )}
            </section>

            <section className="venue-section opening-hours-section">
                <div className="section-header">
                    <div>
                        <h2>
                            Opening Hours
                        </h2>

                        <p>
                            Venue operating hours
                        </p>
                    </div>
                </div>

                <div className="opening-hours-list">
                    {orderedOpeningHours.map(
                        (
                            hours
                        ) => {
                            const day =
                                [
                                    "Sunday",
                                    "Monday",
                                    "Tuesday",
                                    "Wednesday",
                                    "Thursday",
                                    "Friday",
                                    "Saturday"
                                ][
                                    hours.dayOfWeek
                                ];

                            return (
                                <div
                                    key={
                                        hours.dayOfWeek
                                    }
                                    className="opening-hours-row"
                                >
                                    <span className="opening-hours-day">
                                        {day}
                                    </span>

                                    <span
                                        className={
                                            hours.isClosed
                                                ? "opening-hours-time closed"
                                                : "opening-hours-time"
                                        }
                                    >
                                        {hours.isClosed
                                            ? "Closed"
                                            : `${hours.openTime.slice(0, 5)} – ${hours.closeTime.slice(0, 5)}`}
                                    </span>
                                </div>
                            );
                        }
                    )}
                </div>
            </section>

            {bookingSuccess && (
                <div
                    className="success-toast"
                    role="status"
                >
                    <span>
                        ✓
                    </span>

                    <span>
                        {
                            bookingSuccess
                        }
                    </span>
                </div>
            )}
        </div>
    );
}