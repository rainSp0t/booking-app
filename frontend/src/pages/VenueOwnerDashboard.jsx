import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { getMyVenues, updateVenueName } from "../services/venueService";
import { getErrorMessage } from "../services/invitationService";

export default function VenueOwnerDashboard() {
    const [venues, setVenues] = useState([]);
    const [error, setError] = useState("");

    // Renaming a venue (one at a time, directly on its card).
    const [editingVenueId, setEditingVenueId] = useState(null);
    const [nameDraft, setNameDraft] = useState("");
    const [renameError, setRenameError] = useState("");
    const [isRenaming, setIsRenaming] = useState(false);

    function startRenaming(venue) {
        setEditingVenueId(venue.id);
        setNameDraft(venue.name);
        setRenameError("");
    }

    function cancelRenaming() {
        setEditingVenueId(null);
        setNameDraft("");
        setRenameError("");
    }

    async function handleRename(event, venueId) {
        event.preventDefault();

        const newName = nameDraft.trim();

        if (!newName) {
            setRenameError("Venue name cannot be empty.");
            return;
        }

        setRenameError("");
        setIsRenaming(true);

        try {
            const saved = await updateVenueName(venueId, newName);

            // Show the new name immediately without reloading the list.
            setVenues((current) =>
                current.map((venue) =>
                    venue.id === venueId
                        ? { ...venue, name: saved.name }
                        : venue
                )
            );

            cancelRenaming();
        } catch (error) {
            console.error("Failed to rename venue:", error);

            setRenameError(
                getErrorMessage(error, "Failed to rename the venue.")
            );
        } finally {
            setIsRenaming(false);
        }
    }

    useEffect(() => {
        async function loadVenues() {
            try {
                const data = await getMyVenues();

                setVenues(data);
            } catch (error) {
                console.error(
                    "Failed to load venues:",
                    error
                );

                setError("Failed to load your venues.");
            }
        }

        loadVenues();
    }, []);

    if (error) {
        return (
            <div className="venue-owner-page">
                <header className="page-header">
                    <h1>My Venues</h1>
                </header>

                <p className="error-message">
                    {error}
                </p>
            </div>
        );
    }

    return (
        <div className="venue-owner-page">
            <header className="venue-owner-header">
                <div>
                    <h1>My Venues</h1>

                    <p>
                        Manage your venues, courts, opening hours
                        and bookings.
                    </p>
                </div>

                <Link
                    to="/venue-owner/venues/create"
                    className="primary-button"
                >
                    + Create Venue
                </Link>
            </header>

            {venues.length === 0 ? (
                <div className="empty-venues">
                    <h2>No venues yet</h2>

                    <p>
                        Create your first venue to start
                        managing courts and bookings.
                    </p>

                    <Link
                        to="/venue-owner/venues/create"
                        className="primary-button"
                    >
                        Create Your First Venue
                    </Link>
                </div>
            ) : (
                <div className="venue-owner-grid">
                    {venues.map((venue) => (
                        <article
                            key={venue.id}
                            className="owner-venue-card"
                        >
                            <div className="owner-venue-content">
                                <div className="owner-venue-header">
                                    <div>
                                        {editingVenueId === venue.id ? (
                                            <form
                                                className="venue-rename-form"
                                                onSubmit={(event) =>
                                                    handleRename(event, venue.id)
                                                }
                                            >
                                                <label
                                                    htmlFor={`venue-name-${venue.id}`}
                                                    className="visually-hidden"
                                                >
                                                    Venue name
                                                </label>

                                                <input
                                                    id={`venue-name-${venue.id}`}
                                                    type="text"
                                                    value={nameDraft}
                                                    onChange={(event) =>
                                                        setNameDraft(
                                                            event.target.value
                                                        )
                                                    }
                                                    maxLength={100}
                                                    autoFocus
                                                    disabled={isRenaming}
                                                />

                                                <div className="venue-rename-actions">
                                                    <button
                                                        type="submit"
                                                        className="primary-button"
                                                        disabled={isRenaming}
                                                    >
                                                        {isRenaming
                                                            ? "Saving..."
                                                            : "Save"}
                                                    </button>

                                                    <button
                                                        type="button"
                                                        className="secondary-button"
                                                        onClick={cancelRenaming}
                                                        disabled={isRenaming}
                                                    >
                                                        Cancel
                                                    </button>
                                                </div>

                                                {renameError && (
                                                    <p className="form-error">
                                                        {renameError}
                                                    </p>
                                                )}
                                            </form>
                                        ) : (
                                            <div className="venue-name-row">
                                                <h2>{venue.name}</h2>

                                                <button
                                                    type="button"
                                                    className="venue-rename-button"
                                                    onClick={() =>
                                                        startRenaming(venue)
                                                    }
                                                    aria-label={`Rename ${venue.name}`}
                                                >
                                                    Rename
                                                </button>
                                            </div>
                                        )}

                                        <p className="owner-venue-address">
                                            {venue.address}
                                        </p>
                                    </div>
                                </div>

                                <p className="owner-venue-description">
                                    {venue.description ||
                                        "No description provided."}
                                </p>

                                <div className="owner-venue-info owner-venue-info-columns">
                                    <div>
                                        <span>
                                            Booking duration
                                        </span>

                                        <strong>
                                            {
                                                venue.bookingDurationMinutes
                                            }{" "}
                                            minutes
                                        </strong>
                                    </div>

                                    <div>
                                        <span>
                                            Location
                                        </span>

                                        <strong>
                                            {venue.latitude !== null &&
                                            venue.latitude !== undefined
                                                ? "Set"
                                                : "Not set"}{" "}
                                            ·{" "}
                                            <Link
                                                to={`/venue-owner/venues/${venue.id}/location`}
                                                className="owner-venue-inline-link"
                                            >
                                                {venue.latitude !== null &&
                                                venue.latitude !== undefined
                                                    ? "Edit"
                                                    : "Add location"}
                                            </Link>
                                        </strong>
                                    </div>
                                </div>
                            </div>

                            <div className="owner-venue-actions four-actions">
                                <Link
                                    to={`/venue-owner/venues/${venue.id}/edit`}
                                >
                                    Edit Details
                                </Link>

                                <Link
                                    to={`/venue-owner/venues/${venue.id}/courts`}
                                >
                                    Manage Courts
                                </Link>

                                <Link
                                    to={`/venue-owner/venues/${venue.id}/opening-hours`}
                                >
                                    Opening Hours
                                </Link>

                                <Link
                                    to={`/venue-owner/venues/${venue.id}/bookings`}
                                >
                                    Bookings
                                </Link>
                            </div>
                        </article>
                    ))}
                </div>
            )}
        </div>
    );
}