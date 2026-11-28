import { useEffect, useState } from "react";
import { getNearbyVenues, getVenues } from "../services/venueService";
import {
    getCurrentPosition,
    getLocationErrorMessage,
    isGeolocationAvailable
} from "../services/locationService";
import VenueCard from "../components/VenueCard";

// How far the "near me" search reaches. Venues further away (or without a
// location) are still listed below the nearby ones.
const NEARBY_RADIUS_KM = 50;

export default function Home() {
    const [venues, setVenues] = useState([]);
    const [error, setError] = useState("");

    /*
     * Location-based view. nearbyVenues is null in the normal view and an
     * array (nearest first) after the player shares their location.
     * The player's coordinates themselves are never kept in state or
     * saved anywhere: they are only passed straight to the request.
     */
    const [nearbyVenues, setNearbyVenues] = useState(null);
    const [isLocating, setIsLocating] = useState(false);
    const [locationMessage, setLocationMessage] = useState("");

    useEffect(() => {
        async function loadVenues() {
            try {
                const data = await getVenues();
                setVenues(data);
            } catch (error) {
                console.error("Failed to load venues:", error);
                setError("Failed to load venues.");
            }
        }

        loadVenues();
    }, []);

    async function handleFindNearby() {
        setLocationMessage("");

        if (!isGeolocationAvailable()) {
            setLocationMessage(
                "Location isn't available in this browser. It needs a " +
                "secure (HTTPS) connection and location support."
            );
            return;
        }

        setIsLocating(true);

        let position;

        try {
            // The browser shows its own permission prompt the first time.
            position = await getCurrentPosition();
        } catch (locationError) {
            setLocationMessage(getLocationErrorMessage(locationError));
            setIsLocating(false);
            return;
        }

        try {
            const data = await getNearbyVenues(
                position.latitude,
                position.longitude,
                NEARBY_RADIUS_KM
            );

            setNearbyVenues(data);
        } catch (requestError) {
            // Log the failure, but not the coordinates.
            console.error(
                "Failed to load nearby venues:",
                requestError.message
            );

            setLocationMessage(
                "We couldn't load nearby venues. Please try again."
            );
        } finally {
            setIsLocating(false);
        }
    }

    function handleShowAllVenues() {
        setNearbyVenues(null);
        setLocationMessage("");
    }

    const isNearbyView = nearbyVenues !== null;

    // In the nearby view, every venue not in the nearby list is still
    // shown underneath, so nothing disappears.
    const nearbyIds = new Set((nearbyVenues ?? []).map((venue) => venue.id));
    const otherVenues = venues.filter((venue) => !nearbyIds.has(venue.id));

    return (
        <div className="home-page">
            <header className="page-header">
                <h1>Find a venue</h1>
                <p>
                    Browse local courts and find a time that works for you.
                </p>
            </header>

            {error && (
                <p className="error-message">
                    {error}
                </p>
            )}

            <div className="location-bar">
                {isNearbyView ? (
                    <>
                        <p>
                            Showing venues within {NEARBY_RADIUS_KM} km,
                            nearest first.
                        </p>

                        <button
                            type="button"
                            className="secondary-button"
                            onClick={handleShowAllVenues}
                        >
                            Show all venues
                        </button>
                    </>
                ) : (
                    <>
                        <p>
                            Share your location to see the closest venues
                            first. It&apos;s only used to sort venues and is
                            never saved.
                        </p>

                        <button
                            type="button"
                            className="primary-button"
                            onClick={handleFindNearby}
                            disabled={isLocating}
                        >
                            {isLocating
                                ? "Finding your location..."
                                : "Find venues near me"}
                        </button>
                    </>
                )}
            </div>

            {locationMessage && (
                <p className="location-message" role="status">
                    {locationMessage}
                </p>
            )}

            {isNearbyView ? (
                <>
                    <section className="venue-section">
                        <h2>Near you</h2>

                        {nearbyVenues.length === 0 ? (
                            <p className="booking-empty">
                                No venues with a set location were found
                                within {NEARBY_RADIUS_KM} km of you.
                            </p>
                        ) : (
                            <div className="venue-grid">
                                {nearbyVenues.map((venue) => (
                                    <VenueCard
                                        key={venue.id}
                                        venue={venue}
                                        distanceKm={venue.distanceKm}
                                    />
                                ))}
                            </div>
                        )}
                    </section>

                    {otherVenues.length > 0 && (
                        <section className="venue-section">
                            <h2>Other venues</h2>

                            <p className="venue-section-note">
                                Further than {NEARBY_RADIUS_KM} km away, or
                                the venue hasn&apos;t added its location yet.
                            </p>

                            <div className="venue-grid">
                                {otherVenues.map((venue) => (
                                    <VenueCard
                                        key={venue.id}
                                        venue={venue}
                                    />
                                ))}
                            </div>
                        </section>
                    )}
                </>
            ) : venues.length === 0 && !error ? (
                <p>No venues are currently available.</p>
            ) : (
                <div className="venue-grid">
                    {venues.map((venue) => (
                        <VenueCard
                            key={venue.id}
                            venue={venue}
                        />
                    ))}
                </div>
            )}
        </div>
    );
}
