import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import {
    getVenueById,
    createCourt,
    updateCourt,
    updateCourtStatus,
    deleteCourt
} from "../services/venueService";
import { getErrorMessage } from "../services/invitationService";

export default function ManageVenueCourts() {
    const { id } = useParams();
    const navigate = useNavigate();

    const [venue, setVenue] = useState(null);
    const [name, setName] = useState("");
    const [description, setDescription] = useState("");

    const [error, setError] = useState("");
    const [isSubmitting, setIsSubmitting] = useState(false);

    // Editing / status changes on existing courts.
    const [editingCourtId, setEditingCourtId] = useState(null);
    const [editName, setEditName] = useState("");
    const [editDescription, setEditDescription] = useState("");
    const [busyCourtId, setBusyCourtId] = useState(null);
    const [courtError, setCourtError] = useState("");
    const [courtNotice, setCourtNotice] = useState("");

    useEffect(() => {
        async function loadVenue() {
            try {
                const data = await getVenueById(id);

                setVenue(data);
            } catch (error) {
                console.error(
                    "Failed to load venue:",
                    error
                );

                setError("Failed to load venue.");
            }
        }

        loadVenue();
    }, [id]);

    async function refreshVenue() {
        const updatedVenue = await getVenueById(id);

        setVenue(updatedVenue);
    }

    async function handleSubmit(event) {
        event.preventDefault();

        setError("");
        setIsSubmitting(true);

        try {
            await createCourt({
                venueId: Number(id),
                name,
                description
            });

            setName("");
            setDescription("");

            await refreshVenue();
        } catch (error) {
            console.error(
                "Failed to create court:",
                error
            );

            setError(getErrorMessage(error, "Failed to create court."));
        } finally {
            setIsSubmitting(false);
        }
    }

    function startEditing(court) {
        setEditingCourtId(court.id);
        setEditName(court.name);
        setEditDescription(court.description ?? "");
        setCourtError("");
        setCourtNotice("");
    }

    function stopEditing() {
        setEditingCourtId(null);
        setCourtError("");
    }

    /*
     * Runs a change to one court, shows the result and reloads the list.
     */
    async function runCourtAction(court, action, successMessage, fallbackError) {
        setCourtError("");
        setCourtNotice("");
        setBusyCourtId(court.id);

        try {
            await action();
            await refreshVenue();

            setCourtNotice(successMessage);

            return true;
        } catch (error) {
            console.error(fallbackError, error);

            setCourtError(getErrorMessage(error, fallbackError));

            return false;
        } finally {
            setBusyCourtId(null);
        }
    }

    async function handleSaveCourt(event, court) {
        event.preventDefault();

        if (!editName.trim()) {
            setCourtError("Court name cannot be empty.");
            return;
        }

        const saved = await runCourtAction(
            court,
            () => updateCourt(court.id, editName.trim(), editDescription.trim()),
            "Court updated.",
            "Failed to update court."
        );

        if (saved) {
            stopEditing();
        }
    }

    function handleActivate(court) {
        runCourtAction(
            court,
            () => updateCourtStatus(court.id, true),
            `${court.name} is available for booking again.`,
            "Failed to activate court."
        );
    }

    async function handleDeactivate(court) {
        setCourtError("");
        setCourtNotice("");
        setBusyCourtId(court.id);

        try {
            await updateCourtStatus(court.id, false);
            await refreshVenue();

            setCourtNotice(
                `${court.name} is deactivated. Players can no longer see or book it.`
            );
        } catch (error) {
            const affectedCount = error.response?.data?.affectedBookingCount;

            // The court has upcoming bookings: ask before cancelling them,
            // the same way venue closures do.
            if (error.response?.status === 409 && affectedCount) {
                const confirmed = window.confirm(
                    `${court.name} has ${affectedCount} upcoming ` +
                    `booking${affectedCount === 1 ? "" : "s"}.\n\n` +
                    "Deactivating it will cancel " +
                    `${affectedCount === 1 ? "this booking" : "these bookings"} ` +
                    "for everyone in them.\n\nDo you want to continue?"
                );

                if (confirmed) {
                    try {
                        const result = await updateCourtStatus(
                            court.id,
                            false,
                            true
                        );

                        await refreshVenue();

                        setCourtNotice(
                            `${court.name} is deactivated and ` +
                            `${result.cancelledBookingCount} booking` +
                            `${result.cancelledBookingCount === 1 ? " was" : "s were"} cancelled.`
                        );
                    } catch (retryError) {
                        console.error("Failed to deactivate court:", retryError);

                        setCourtError(
                            getErrorMessage(retryError, "Failed to deactivate court.")
                        );
                    }
                }
            } else {
                console.error("Failed to deactivate court:", error);

                setCourtError(
                    getErrorMessage(error, "Failed to deactivate court.")
                );
            }
        } finally {
            setBusyCourtId(null);
        }
    }

    function handleDelete(court) {
        const confirmed = window.confirm(
            `Delete ${court.name}? This can't be undone.\n\n` +
            "Only courts that have never been booked can be deleted."
        );

        if (!confirmed) {
            return;
        }

        runCourtAction(
            court,
            () => deleteCourt(court.id),
            `${court.name} was deleted.`,
            "Failed to delete court."
        );
    }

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

    const activeCount = venue.courts.filter((court) => court.isActive).length;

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
                <h1>Manage Courts</h1>
                <p>{venue.name}</p>
            </header>

            <section className="management-section">
                <div className="management-section-header">
                    <div>
                        <h2>Courts</h2>
                        <p>
                            Edit your courts, or deactivate one to stop new
                            bookings (for example during repairs).
                        </p>
                    </div>

                    <span
                        className="management-count"
                        title={`${activeCount} of ${venue.courts.length} active`}
                    >
                        {venue.courts.length}
                    </span>
                </div>

                {courtNotice && (
                    <p className="session-notice" role="status">
                        {courtNotice}
                    </p>
                )}

                {courtError && (
                    <p className="form-error court-error" role="alert">
                        {courtError}
                    </p>
                )}

                {venue.courts.length === 0 ? (
                    <div className="management-empty">
                        <p>
                            No courts have been added yet.
                        </p>
                    </div>
                ) : (
                    <div className="management-card-grid">
                        {venue.courts.map((court) => {
                            const isBusy = busyCourtId === court.id;

                            return (
                                <article
                                    key={court.id}
                                    className={`management-card owner-court-card ${
                                        court.isActive ? "" : "owner-court-card-inactive"
                                    }`}
                                >
                                    {editingCourtId === court.id ? (
                                        <form
                                            className="court-edit-form"
                                            onSubmit={(event) =>
                                                handleSaveCourt(event, court)
                                            }
                                        >
                                            <div className="form-field">
                                                <label htmlFor={`court-name-${court.id}`}>
                                                    Court Name
                                                </label>

                                                <input
                                                    id={`court-name-${court.id}`}
                                                    type="text"
                                                    value={editName}
                                                    onChange={(event) =>
                                                        setEditName(event.target.value)
                                                    }
                                                    maxLength={100}
                                                    autoFocus
                                                    required
                                                />
                                            </div>

                                            <div className="form-field">
                                                <label htmlFor={`court-description-${court.id}`}>
                                                    Description
                                                </label>

                                                <textarea
                                                    id={`court-description-${court.id}`}
                                                    value={editDescription}
                                                    onChange={(event) =>
                                                        setEditDescription(event.target.value)
                                                    }
                                                    maxLength={500}
                                                    rows={3}
                                                />
                                            </div>

                                            <div className="court-actions">
                                                <button
                                                    type="button"
                                                    className="secondary-button"
                                                    onClick={stopEditing}
                                                    disabled={isBusy}
                                                >
                                                    Cancel
                                                </button>

                                                <button
                                                    type="submit"
                                                    className="primary-button"
                                                    disabled={isBusy}
                                                >
                                                    {isBusy ? "Saving..." : "Save"}
                                                </button>
                                            </div>
                                        </form>
                                    ) : (
                                        <>
                                            <div>
                                                <div className="owner-court-card-header">
                                                    <h3>{court.name}</h3>

                                                    <span
                                                        className={`court-status ${
                                                            court.isActive
                                                                ? "active"
                                                                : "inactive"
                                                        }`}
                                                    >
                                                        {court.isActive
                                                            ? "Active"
                                                            : "Deactivated"}
                                                    </span>
                                                </div>

                                                <p>
                                                    {court.description ||
                                                        "No description provided."}
                                                </p>
                                            </div>

                                            <div className="court-actions">
                                                <button
                                                    type="button"
                                                    className="secondary-button"
                                                    onClick={() => startEditing(court)}
                                                    disabled={isBusy}
                                                >
                                                    Edit
                                                </button>

                                                {court.isActive ? (
                                                    <button
                                                        type="button"
                                                        className="secondary-button"
                                                        onClick={() => handleDeactivate(court)}
                                                        disabled={isBusy}
                                                    >
                                                        {isBusy ? "Please wait..." : "Deactivate"}
                                                    </button>
                                                ) : (
                                                    <button
                                                        type="button"
                                                        className="secondary-button"
                                                        onClick={() => handleActivate(court)}
                                                        disabled={isBusy}
                                                    >
                                                        {isBusy ? "Please wait..." : "Activate"}
                                                    </button>
                                                )}

                                                <button
                                                    type="button"
                                                    className="link-button"
                                                    onClick={() => handleDelete(court)}
                                                    disabled={isBusy}
                                                >
                                                    Delete
                                                </button>
                                            </div>
                                        </>
                                    )}
                                </article>
                            );
                        })}
                    </div>
                )}
            </section>

            <section className="management-section">
                <div className="management-section-header">
                    <div>
                        <h2>Add Court</h2>
                        <p>
                            Add a new court to this venue.
                        </p>
                    </div>
                </div>

                <form
                    className="management-form"
                    onSubmit={handleSubmit}
                >
                    <div className="form-field">
                        <label htmlFor="name">
                            Court Name
                        </label>

                        <input
                            id="name"
                            type="text"
                            value={name}
                            onChange={(event) =>
                                setName(event.target.value)
                            }
                            placeholder="e.g. Court 3"
                            required
                        />
                    </div>

                    <div className="form-field">
                        <label htmlFor="description">
                            Description
                        </label>

                        <textarea
                            id="description"
                            value={description}
                            onChange={(event) =>
                                setDescription(
                                    event.target.value
                                )
                            }
                            placeholder="Describe this court..."
                            rows={4}
                        />
                    </div>

                    {error && (
                        <div className="form-error">
                            {error}
                        </div>
                    )}

                    <div className="form-actions">
                        <button
                            type="button"
                            className="secondary-button"
                            onClick={() =>
                                navigate("/venue-owner")
                            }
                        >
                            Cancel
                        </button>

                        <button
                            type="submit"
                            className="primary-button"
                            disabled={isSubmitting}
                        >
                            {isSubmitting
                                ? "Adding..."
                                : "Add Court"}
                        </button>
                    </div>
                </form>
            </section>
        </div>
    );
}
