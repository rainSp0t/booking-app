import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import {
    getVenueById,
    updateVenueDetails
} from "../services/venueService";
import { getErrorMessage } from "../services/invitationService";

/*
 * Lets a venue owner edit their venue's details after creating it.
 * The address is edited on the location page, so it stays matched to
 * the map pin.
 */
export default function EditVenue() {
    const { id } = useParams();
    const navigate = useNavigate();

    const [venue, setVenue] = useState(null);
    const [name, setName] = useState("");
    const [description, setDescription] = useState("");
    const [contactNumber, setContactNumber] = useState("");
    const [bookingDurationMinutes, setBookingDurationMinutes] = useState(60);
    const [savedDuration, setSavedDuration] = useState(60);

    const [loadError, setLoadError] = useState("");
    const [error, setError] = useState("");
    const [notice, setNotice] = useState("");
    const [isSaving, setIsSaving] = useState(false);

    useEffect(() => {
        async function loadVenue() {
            try {
                const data = await getVenueById(id);

                setVenue(data);
                setName(data.name);
                setDescription(data.description ?? "");
                setContactNumber(data.contactNumber ?? "");
                setBookingDurationMinutes(data.bookingDurationMinutes);
                setSavedDuration(data.bookingDurationMinutes);
            } catch (error) {
                console.error("Failed to load venue:", error);

                setLoadError("Failed to load venue.");
            }
        }

        loadVenue();
    }, [id]);

    async function handleSubmit(event) {
        event.preventDefault();

        setError("");
        setNotice("");

        if (!name.trim()) {
            setError("Venue name cannot be empty.");
            return;
        }

        setIsSaving(true);

        try {
            const saved = await updateVenueDetails(id, {
                name: name.trim(),
                description: description.trim(),
                contactNumber: contactNumber.trim(),
                bookingDurationMinutes: Number(bookingDurationMinutes)
            });

            setName(saved.name);
            setDescription(saved.description);
            setContactNumber(saved.contactNumber);
            setBookingDurationMinutes(saved.bookingDurationMinutes);
            setSavedDuration(saved.bookingDurationMinutes);
            setNotice("Venue details saved.");
        } catch (error) {
            console.error("Failed to update venue:", error);

            setError(getErrorMessage(error, "Failed to save venue details."));
        } finally {
            setIsSaving(false);
        }
    }

    if (loadError) {
        return (
            <div className="create-venue-page">
                <p className="error-message">{loadError}</p>
            </div>
        );
    }

    if (!venue) {
        return <p>Loading venue...</p>;
    }

    const durationChanged =
        Number(bookingDurationMinutes) !== Number(savedDuration);

    return (
        <div className="create-venue-page">
            <button
                type="button"
                className="back-button"
                onClick={() => navigate("/venue-owner")}
            >
                ← Back to My Venues
            </button>

            <div className="form-header">
                <h1>Edit Venue</h1>

                <p>Update your venue&apos;s details and booking settings.</p>
            </div>

            <form className="venue-form" onSubmit={handleSubmit}>
                <div className="form-section">
                    <h2>Venue Details</h2>

                    <div className="form-field">
                        <label htmlFor="name">Venue Name</label>

                        <input
                            id="name"
                            type="text"
                            value={name}
                            onChange={(event) => setName(event.target.value)}
                            maxLength={100}
                            required
                        />
                    </div>

                    <div className="form-field">
                        <label htmlFor="description">Description</label>

                        <textarea
                            id="description"
                            value={description}
                            onChange={(event) =>
                                setDescription(event.target.value)
                            }
                            placeholder="Describe your venue..."
                            maxLength={1000}
                            rows={4}
                        />
                    </div>

                    <div className="form-field">
                        <label htmlFor="contactNumber">Contact Number</label>

                        <input
                            id="contactNumber"
                            type="tel"
                            value={contactNumber}
                            onChange={(event) =>
                                setContactNumber(event.target.value)
                            }
                            maxLength={30}
                        />
                    </div>

                    <div className="form-field">
                        <span className="form-field-label">Address</span>

                        <p className="form-readonly-value">
                            {venue.address}
                        </p>

                        <span className="form-help">
                            The address is changed together with the map pin
                            on the{" "}
                            <Link to={`/venue-owner/venues/${id}/location`}>
                                venue location page
                            </Link>
                            .
                        </span>
                    </div>
                </div>

                <div className="form-section">
                    <h2>Booking Settings</h2>

                    <div className="form-field">
                        <label htmlFor="bookingDurationMinutes">
                            Booking Duration
                        </label>

                        <select
                            id="bookingDurationMinutes"
                            value={bookingDurationMinutes}
                            onChange={(event) =>
                                setBookingDurationMinutes(event.target.value)
                            }
                        >
                            <option value="30">30 minutes</option>
                            <option value="60">60 minutes</option>
                        </select>

                        <span className="form-help">
                            {durationChanged
                                ? "New bookings will use this slot length. " +
                                  "Existing bookings keep their current times, " +
                                  "and those times stay unavailable to others."
                                : "This determines the length of each available booking slot."}
                        </span>
                    </div>
                </div>

                {notice && (
                    <p className="session-notice" role="status">
                        {notice}
                    </p>
                )}

                {error && (
                    <div className="form-error">
                        {error}
                    </div>
                )}

                <div className="form-actions">
                    <button
                        type="button"
                        className="secondary-button"
                        onClick={() => navigate("/venue-owner")}
                    >
                        Back
                    </button>

                    <button
                        type="submit"
                        className="primary-button"
                        disabled={isSaving}
                    >
                        {isSaving ? "Saving..." : "Save Changes"}
                    </button>
                </div>
            </form>
        </div>
    );
}
