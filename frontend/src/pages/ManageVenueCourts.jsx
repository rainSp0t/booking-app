import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import {
    getVenueById,
    createCourt
} from "../services/venueService";

export default function ManageVenueCourts() {
    const { id } = useParams();
    const navigate = useNavigate();

    const [venue, setVenue] = useState(null);
    const [name, setName] = useState("");
    const [description, setDescription] = useState("");

    const [error, setError] = useState("");
    const [isSubmitting, setIsSubmitting] = useState(false);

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

            const updatedVenue = await getVenueById(id);
            setVenue(updatedVenue);
        } catch (error) {
            console.error(
                "Failed to create court:",
                error
            );

            setError(
                error.response?.data ||
                "Failed to create court."
            );
        } finally {
            setIsSubmitting(false);
        }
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
                            Manage the courts available at this venue.
                        </p>
                    </div>

                    <span className="management-count">
                        {venue.courts.length}
                    </span>
                </div>

                {venue.courts.length === 0 ? (
                    <div className="management-empty">
                        <p>
                            No courts have been added yet.
                        </p>
                    </div>
                ) : (
                    <div className="management-card-grid">
                        {venue.courts.map((court) => (
                            <article
                                key={court.id}
                                className="management-card"
                            >
                                <div>
                                    <h3>{court.name}</h3>

                                    <p>
                                        {court.description ||
                                            "No description provided."}
                                    </p>
                                </div>
                            </article>
                        ))}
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