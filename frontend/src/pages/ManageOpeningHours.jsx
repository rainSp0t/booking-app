import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import {
    getVenueById,
    getOpeningHours,
    createOpeningHours,
    updateOpeningHours,
    deleteOpeningHours,
    getVenueClosures,
    createVenueClosure,
    deleteVenueClosure
} from "../services/venueService";

const daysOfWeek = [
    { value: 0, label: "Sunday" },
    { value: 1, label: "Monday" },
    { value: 2, label: "Tuesday" },
    { value: 3, label: "Wednesday" },
    { value: 4, label: "Thursday" },
    { value: 5, label: "Friday" },
    { value: 6, label: "Saturday" }
];

function formatDate(dateString) {
    // Extract the YYYY-MM-DD portion of the date.
    const datePart = String(dateString).slice(0, 10);

    const [year, month, day] = datePart
        .split("-")
        .map(Number);

    // Construct a local date to avoid timezone shifts.
    const date = new Date(year, month - 1, day);

    return date.toLocaleDateString("en-NZ", {
        weekday: "long",
        day: "numeric",
        month: "long",
        year: "numeric"
    });
}

function getTodayDateString() {
    const today = new Date();

    const year = today.getFullYear();
    const month = String(today.getMonth() + 1).padStart(2, "0");
    const day = String(today.getDate()).padStart(2, "0");

    return `${year}-${month}-${day}`;
}

export default function ManageOpeningHours() {
    const { id } = useParams();
    const navigate = useNavigate();

    const [venue, setVenue] = useState(null);
    const [openingHours, setOpeningHours] = useState([]);
    const [closures, setClosures] = useState([]);

    const [editingId, setEditingId] = useState(null);

    const [dayOfWeek, setDayOfWeek] = useState("");
    const [openTime, setOpenTime] = useState("08:00");
    const [closeTime, setCloseTime] = useState("22:00");
    const [isClosed, setIsClosed] = useState(false);

    const [closureDate, setClosureDate] = useState("");
    const [closureReason, setClosureReason] = useState("");

    const [error, setError] = useState("");
    const [closureError, setClosureError] = useState("");

    const [isSubmitting, setIsSubmitting] = useState(false);
    const [isCreatingClosure, setIsCreatingClosure] = useState(false);

    useEffect(() => {
        async function loadData() {
            try {
                const [
                    venueData,
                    openingHoursData,
                    closuresData
                ] = await Promise.all([
                    getVenueById(id),
                    getOpeningHours(id),
                    getVenueClosures(id)
                ]);

                setVenue(venueData);
                setOpeningHours(openingHoursData);
                setClosures(closuresData);
            } catch (error) {
                console.error(
                    "Failed to load opening hours:",
                    error
                );

                setError(
                    "Failed to load opening hours."
                );
            }
        }

        loadData();
    }, [id]);

    function resetForm() {
        setEditingId(null);
        setDayOfWeek("");
        setOpenTime("08:00");
        setCloseTime("22:00");
        setIsClosed(false);
        setError("");
    }

    function resetClosureForm() {
        setClosureDate("");
        setClosureReason("");
        setClosureError("");
    }

    function startEditing(hours) {
        setEditingId(hours.id);
        setDayOfWeek(String(hours.dayOfWeek));
        setOpenTime(hours.openTime.slice(0, 5));
        setCloseTime(hours.closeTime.slice(0, 5));
        setIsClosed(hours.isClosed);
        setError("");
    }

    async function refreshOpeningHours() {
        const data = await getOpeningHours(id);

        setOpeningHours(data);
    }

    async function refreshClosures() {
        const data = await getVenueClosures(id);

        setClosures(data);
    }

    async function handleSubmit(event) {
        event.preventDefault();

        if (dayOfWeek === "") {
            setError("Please select a day.");
            return;
        }

        setError("");
        setIsSubmitting(true);

        try {
            const data = {
                dayOfWeek: Number(dayOfWeek),
                openTime: `${openTime}:00`,
                closeTime: `${closeTime}:00`,
                isClosed
            };

            if (editingId !== null) {
                await updateOpeningHours(
                    editingId,
                    data
                );
            } else {
                await createOpeningHours({
                    venueId: Number(id),
                    ...data
                });
            }

            await refreshOpeningHours();
            resetForm();
        } catch (error) {
            console.error(
                "Failed to save opening hours:",
                error
            );

            setError(
                error.response?.data ||
                "Failed to save opening hours."
            );
        } finally {
            setIsSubmitting(false);
        }
    }

    async function handleDelete(hoursId) {
        const confirmed = window.confirm(
            "Are you sure you want to delete these opening hours?"
        );

        if (!confirmed) {
            return;
        }

        try {
            await deleteOpeningHours(hoursId);

            await refreshOpeningHours();

            if (editingId === hoursId) {
                resetForm();
            }
        } catch (error) {
            console.error(
                "Failed to delete opening hours:",
                error
            );

            setError(
                error.response?.data ||
                "Failed to delete opening hours."
            );
        }
    }

    async function handleCreateClosure(event) {
        event.preventDefault();

        if (!closureDate) {
            setClosureError("Please select a date.");
            return;
        }

        setClosureError("");
        setIsCreatingClosure(true);

        const closureData = {
            venueId: Number(id),
            date: closureDate,
            reason: closureReason.trim() || null,
            cancelAffectedBookings: false
        };

        try {
            await createVenueClosure(closureData);

            await refreshClosures();
            resetClosureForm();
        } catch (error) {
            console.error(
                "Failed to create venue closure:",
                error
            );

            if (error.response?.status === 409) {
                const affectedBookingCount =
                    error.response.data?.affectedBookingCount ?? 0;

                const confirmed = window.confirm(
                    `There ${
                        affectedBookingCount === 1
                            ? "is 1 existing booking"
                            : `are ${affectedBookingCount} existing bookings`
                    } on this date.\n\n` +
                    "Closing the venue will cancel these bookings.\n\n" +
                    "Do you want to continue?"
                );

                if (confirmed) {
                    try {
                        await createVenueClosure({
                            ...closureData,
                            cancelAffectedBookings: true
                        });

                        await refreshClosures();
                        resetClosureForm();
                    } catch (retryError) {
                        console.error(
                            "Failed to create venue closure:",
                            retryError
                        );

                        setClosureError(
                            retryError.response?.data ||
                            "Failed to create venue closure."
                        );
                    }
                }
            } else {
                setClosureError(
                    error.response?.data ||
                    "Failed to create venue closure."
                );
            }
        } finally {
            setIsCreatingClosure(false);
        }
    }

    async function handleDeleteClosure(closureId) {
        const confirmed = window.confirm(
            "Are you sure you want to remove this venue closure?"
        );

        if (!confirmed) {
            return;
        }

        try {
            await deleteVenueClosure(closureId);

            await refreshClosures();
        } catch (error) {
            console.error(
                "Failed to delete venue closure:",
                error
            );

            setClosureError(
                error.response?.data ||
                "Failed to remove venue closure."
            );
        }
    }

    const configuredDays = new Set(
        openingHours.map((hours) =>
            Number(hours.dayOfWeek)
        )
    );

    const availableDays = daysOfWeek.filter(
        (day) =>
            !configuredDays.has(day.value) ||
            (
                editingId !== null &&
                day.value === Number(dayOfWeek)
            )
    );

    const orderedOpeningHours = [...openingHours].sort(
        (a, b) => {
            const dayA =
                Number(a.dayOfWeek) === 0
                    ? 7
                    : Number(a.dayOfWeek);

            const dayB =
                Number(b.dayOfWeek) === 0
                    ? 7
                    : Number(b.dayOfWeek);

            return dayA - dayB;
        }
    );

    const orderedClosures = [...closures].sort(
        (a, b) =>
            new Date(a.date) - new Date(b.date)
    );

    if (error && !venue) {
        return (
            <div className="management-page">
                <p className="error-message">{error}</p>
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
                onClick={() => navigate("/venue-owner")}
            >
                ← Back to My Venues
            </button>

            <header className="management-page-header">
                <h1>Manage Opening Hours</h1>
                <p>{venue.name}</p>
            </header>

            <section className="management-section">
                <div className="management-section-header">
                    <div>
                        <h2>Weekly Schedule</h2>
                        <p>
                            Configure the normal opening hours
                            for each day of the week.
                        </p>
                    </div>
                </div>

                {openingHours.length === 0 ? (
                    <div className="management-empty">
                        <p>
                            No opening hours have been configured yet.
                        </p>
                    </div>
                ) : (
                    <div className="opening-hours-management-list">
                        {orderedOpeningHours.map((hours) => {
                            const day = daysOfWeek.find(
                                (item) =>
                                    item.value ===
                                    Number(hours.dayOfWeek)
                            );

                            return (
                                <div
                                    key={hours.id}
                                    className="opening-hours-management-row"
                                >
                                    <div className="opening-hours-management-day">
                                        <strong>
                                            {day?.label ??
                                                "Unknown day"}
                                        </strong>

                                        <span>
                                            {hours.isClosed
                                                ? "Closed"
                                                : `${hours.openTime.slice(0, 5)} – ${hours.closeTime.slice(0, 5)}`}
                                        </span>
                                    </div>

                                    <div className="management-row-actions">
                                        <button
                                            type="button"
                                            className="secondary-button small"
                                            onClick={() =>
                                                startEditing(hours)
                                            }
                                        >
                                            Edit
                                        </button>

                                        <button
                                            type="button"
                                            className="danger-button"
                                            onClick={() =>
                                                handleDelete(
                                                    hours.id
                                                )
                                            }
                                        >
                                            Delete
                                        </button>
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                )}
            </section>

            <section className="management-section">
                <div className="management-section-header">
                    <div>
                        <h2>
                            {editingId !== null
                                ? "Edit Opening Hours"
                                : "Add Opening Hours"}
                        </h2>

                        <p>
                            {editingId !== null
                                ? "Update the recurring schedule for this day."
                                : "Add a recurring schedule for an unconfigured day."}
                        </p>
                    </div>
                </div>

                {error && (
                    <div className="form-error">
                        {error}
                    </div>
                )}

                {editingId === null &&
                    availableDays.length === 0 && (
                        <div className="management-empty">
                            <p>
                                Opening hours have been configured
                                for every day of the week.
                            </p>
                        </div>
                    )}

                {(editingId !== null ||
                    availableDays.length > 0) && (
                    <form
                        className="management-form"
                        onSubmit={handleSubmit}
                    >
                        <div className="form-field">
                            <label htmlFor="dayOfWeek">
                                Day
                            </label>

                            <select
                                id="dayOfWeek"
                                value={dayOfWeek}
                                onChange={(event) =>
                                    setDayOfWeek(
                                        event.target.value
                                    )
                                }
                                required
                            >
                                <option value="">
                                    Select a day
                                </option>

                                {availableDays.map((day) => (
                                    <option
                                        key={day.value}
                                        value={day.value}
                                    >
                                        {day.label}
                                    </option>
                                ))}
                            </select>
                        </div>

                        <div className="management-form-grid">
                            <div className="form-field">
                                <label htmlFor="openTime">
                                    Opening Time
                                </label>

                                <input
                                    id="openTime"
                                    type="time"
                                    value={openTime}
                                    onChange={(event) =>
                                        setOpenTime(
                                            event.target.value
                                        )
                                    }
                                    disabled={isClosed}
                                />
                            </div>

                            <div className="form-field">
                                <label htmlFor="closeTime">
                                    Closing Time
                                </label>

                                <input
                                    id="closeTime"
                                    type="time"
                                    value={closeTime}
                                    onChange={(event) =>
                                        setCloseTime(
                                            event.target.value
                                        )
                                    }
                                    disabled={isClosed}
                                />
                            </div>
                        </div>

                        <label className="checkbox-field">
                            <input
                                id="isClosed"
                                type="checkbox"
                                checked={isClosed}
                                onChange={(event) =>
                                    setIsClosed(
                                        event.target.checked
                                    )
                                }
                            />

                            <span>
                                Venue is closed on this day
                            </span>
                        </label>

                        <div className="form-actions">
                            {editingId !== null && (
                                <button
                                    type="button"
                                    className="secondary-button"
                                    onClick={resetForm}
                                >
                                    Cancel Edit
                                </button>
                            )}

                            <button
                                type="submit"
                                className="primary-button"
                                disabled={isSubmitting}
                            >
                                {isSubmitting
                                    ? "Saving..."
                                    : editingId !== null
                                        ? "Save Changes"
                                        : "Add Opening Hours"}
                            </button>
                        </div>
                    </form>
                )}
            </section>

            <section className="management-section">
                <div className="management-section-header">
                    <div>
                        <h2>One-Time Closures</h2>

                        <p>
                            Close your venue for a specific
                            upcoming date without changing the
                            weekly schedule.
                        </p>
                    </div>
                </div>

                {orderedClosures.length === 0 ? (
                    <div className="management-empty">
                        <p>
                            No one-time closures have been scheduled.
                        </p>
                    </div>
                ) : (
                    <div className="opening-hours-management-list">
                        {orderedClosures.map((closure) => (
                            <div
                                key={closure.id}
                                className="opening-hours-management-row"
                            >
                                <div className="opening-hours-management-day">
                                    <strong>
                                        {formatDate(closure.date)}
                                    </strong>

                                    <span>
                                        {closure.reason ||
                                            "No reason provided"}
                                    </span>
                                </div>

                                <div className="management-row-actions">
                                    <button
                                        type="button"
                                        className="danger-button"
                                        onClick={() =>
                                            handleDeleteClosure(
                                                closure.id
                                            )
                                        }
                                    >
                                        Remove
                                    </button>
                                </div>
                            </div>
                        ))}
                    </div>
                )}

                <form
                    className="management-form closure-form"
                    onSubmit={handleCreateClosure}
                >
                    <div className="management-form-grid">
                        <div className="form-field">
                            <label htmlFor="closureDate">
                                Date
                            </label>

                            <input
                                id="closureDate"
                                type="date"
                                value={closureDate}
                                min={getTodayDateString()}
                                onChange={(event) =>
                                    setClosureDate(
                                        event.target.value
                                    )
                                }
                                required
                            />
                        </div>

                        <div className="form-field">
                            <label htmlFor="closureReason">
                                Reason
                            </label>

                            <input
                                id="closureReason"
                                type="text"
                                value={closureReason}
                                onChange={(event) =>
                                    setClosureReason(
                                        event.target.value
                                    )
                                }
                                placeholder="e.g. Private event"
                            />
                        </div>
                    </div>

                    {closureError && (
                        <div className="form-error">
                            {closureError}
                        </div>
                    )}

                    <div className="form-actions">
                        <button
                            type="submit"
                            className="primary-button"
                            disabled={isCreatingClosure}
                        >
                            {isCreatingClosure
                                ? "Closing Venue..."
                                : "Close Venue for This Date"}
                        </button>
                    </div>
                </form>
            </section>
        </div>
    );
}