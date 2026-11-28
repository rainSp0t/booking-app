import { useEffect, useState } from "react";
import { useLocation, useNavigate, useParams } from "react-router-dom";
import {
    getVenueById,
    updateVenueLocation
} from "../services/venueService";
import { searchAddress } from "../services/geocodingService";
import { getErrorMessage } from "../services/invitationService";
import LocationPicker from "../components/LocationPicker";

/*
 * Lets a venue owner set their venue's location:
 *  1. type the address and click "Search address";
 *  2. pick the right match if there are several;
 *  3. drag the pin on the map to the exact spot;
 *  4. click "Save location".
 * Existing locations open with the pin already in place.
 *
 * Searches only run when the owner clicks the button (never while
 * typing), and the button is disabled while a search is in progress.
 * The backend enforces the 1-request-per-second limit for the whole app.
 */
export default function VenueLocation() {
    const { id } = useParams();
    const navigate = useNavigate();
    const routeLocation = useLocation();

    const [venue, setVenue] = useState(null);
    const [loadError, setLoadError] = useState("");

    // Address search
    const [address, setAddress] = useState("");
    const [results, setResults] = useState([]);
    const [selectedResult, setSelectedResult] = useState(null);
    const [isSearching, setIsSearching] = useState(false);
    const [searchMessage, setSearchMessage] = useState("");

    // The pin on the map, and the location last saved to the server.
    const [position, setPosition] = useState(null);
    const [savedPosition, setSavedPosition] = useState(null);

    // The address last saved: the text shown on venue cards. Saving the
    // location also saves the address box, so the two always match.
    const [savedAddress, setSavedAddress] = useState("");

    // Saving
    const [isSaving, setIsSaving] = useState(false);
    const [saveError, setSaveError] = useState("");
    const [notice, setNotice] = useState(
        routeLocation.state?.justCreated
            ? "Venue created! Now set its location so players can see " +
              "how far away it is. You can also do this later."
            : ""
    );

    useEffect(() => {
        async function loadVenue() {
            try {
                const data = await getVenueById(id);

                setVenue(data);
                setAddress(data.address ?? "");
                setSavedAddress(data.address ?? "");

                // Existing location: show the pin where it was saved.
                if (data.latitude !== null && data.longitude !== null) {
                    const existing = {
                        latitude: Number(data.latitude),
                        longitude: Number(data.longitude)
                    };

                    setPosition(existing);
                    setSavedPosition(existing);
                }
            } catch (error) {
                console.error("Failed to load venue:", error);

                setLoadError("Failed to load venue.");
            }
        }

        loadVenue();
    }, [id]);

    async function handleSearch(event) {
        event.preventDefault();

        const query = address.trim();

        if (query.length < 3) {
            setSearchMessage("Please enter your venue's address.");
            return;
        }

        setSearchMessage("");
        setNotice("");
        setResults([]);
        setSelectedResult(null);
        setIsSearching(true);

        try {
            const matches = await searchAddress(query);

            if (matches.length === 0) {
                setSearchMessage(
                    "No matching addresses were found. Try adding the " +
                    "suburb, city or country, or check the spelling."
                );
            } else if (matches.length === 1) {
                // Only one match: use it straight away.
                selectResult(matches[0]);
            } else {
                setResults(matches);
                setSearchMessage(
                    `${matches.length} matches found. Choose the correct one.`
                );
            }
        } catch (error) {
            console.error("Address search failed:", error);

            setSearchMessage(
                getErrorMessage(
                    error,
                    "Address search is unavailable right now. Please try again later."
                )
            );
        } finally {
            setIsSearching(false);
        }
    }

    function selectResult(result) {
        setSelectedResult(result);
        setPosition({
            latitude: Number(result.latitude),
            longitude: Number(result.longitude)
        });
        setSaveError("");
        setNotice("");
    }

    function handlePinMoved(newPosition) {
        setPosition(newPosition);
        setSaveError("");
        setNotice("");
    }

    async function handleSave() {
        if (!position) {
            return;
        }

        const trimmedAddress = address.trim();

        if (!trimmedAddress) {
            setSaveError(
                "Please enter the venue's address. It's shown on your venue card."
            );
            return;
        }

        setSaveError("");
        setNotice("");
        setIsSaving(true);

        try {
            // Save the address together with the pin, so venue cards
            // show the address that matches the new location.
            const saved = await updateVenueLocation(
                id,
                position.latitude,
                position.longitude,
                trimmedAddress
            );

            const savedNow = {
                latitude: Number(saved.latitude),
                longitude: Number(saved.longitude)
            };

            setSavedPosition(savedNow);
            setPosition(savedNow);
            setAddress(saved.address);
            setSavedAddress(saved.address);
            setNotice("Location and address saved.");
        } catch (error) {
            console.error("Failed to save venue location:", error);

            setSaveError(
                getErrorMessage(error, "Failed to save the location.")
            );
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

    const hasUnsavedChanges =
        position !== null &&
        (savedPosition === null ||
            position.latitude !== savedPosition.latitude ||
            position.longitude !== savedPosition.longitude ||
            address.trim() !== savedAddress);

    return (
        <div className="create-venue-page venue-location-page">
            <button
                type="button"
                className="back-button"
                onClick={() => navigate("/venue-owner")}
            >
                ← Back to My Venues
            </button>

            <div className="form-header">
                <h1>Venue Location</h1>

                <p>
                    Set where <strong>{venue.name}</strong> is, so players
                    who choose &quot;Find venues near me&quot; can see how
                    far away it is.
                </p>
            </div>

            {notice && (
                <p className="session-notice" role="status">
                    {notice}
                </p>
            )}

            <div className="venue-form">
                {/* Step 1 and 2: search for the address */}
                <form className="form-section" onSubmit={handleSearch}>
                    <h2>1. Find the address</h2>

                    <div className="form-field">
                        <label htmlFor="venue-address">
                            Venue address
                        </label>

                        <div className="address-search-row">
                            <input
                                id="venue-address"
                                type="text"
                                value={address}
                                onChange={(event) =>
                                    setAddress(event.target.value)
                                }
                                placeholder="e.g. 123 Example Street, Auckland, New Zealand"
                                maxLength={200}
                                autoComplete="street-address"
                            />

                            <button
                                type="submit"
                                className="primary-button"
                                disabled={isSearching}
                            >
                                {isSearching
                                    ? "Searching..."
                                    : "Search address"}
                            </button>
                        </div>

                        <span className="form-help">
                            Include the street, suburb and city for the best
                            results. This address is shown on your venue
                            card and is saved together with the pin.
                        </span>
                    </div>

                    {searchMessage && (
                        <p className="location-message" role="status">
                            {searchMessage}
                        </p>
                    )}

                    {results.length > 1 && (
                        <ul className="address-results">
                            {results.map((result, index) => (
                                <li key={`${result.latitude},${result.longitude},${index}`}>
                                    <button
                                        type="button"
                                        className={
                                            result === selectedResult
                                                ? "address-result selected"
                                                : "address-result"
                                        }
                                        onClick={() => selectResult(result)}
                                        aria-pressed={result === selectedResult}
                                    >
                                        {result.displayName}
                                    </button>
                                </li>
                            ))}
                        </ul>
                    )}

                    {(results.length > 0 || selectedResult) && (
                        <p className="address-attribution">
                            Address search by{" "}
                            <a
                                href="https://nominatim.openstreetmap.org/"
                                target="_blank"
                                rel="noreferrer"
                            >
                                Nominatim
                            </a>
                            , data &copy;{" "}
                            <a
                                href="https://www.openstreetmap.org/copyright"
                                target="_blank"
                                rel="noreferrer"
                            >
                                OpenStreetMap contributors
                            </a>
                        </p>
                    )}
                </form>

                {/* Step 3: fine-tune on the map */}
                <section className="form-section">
                    <h2>2. Place the pin on your venue</h2>

                    {position ? (
                        <>
                            <p className="form-help">
                                The pin marks your venue&apos;s exact
                                location. Drag it, or click the map, to put
                                it on your entrance. Zoom in for accuracy.
                            </p>

                            <LocationPicker
                                position={position}
                                onPositionChange={handlePinMoved}
                            />
                        </>
                    ) : (
                        <p className="booking-empty">
                            Search for your venue&apos;s address above and the
                            map will appear here.
                        </p>
                    )}
                </section>

                {saveError && (
                    <div className="form-error">
                        {saveError}
                    </div>
                )}

                {/* Step 4: save */}
                <div className="form-actions location-actions">
                    <span className="location-save-status">
                        {position === null
                            ? "No location set yet."
                            : hasUnsavedChanges
                                ? "You have unsaved changes."
                                : "Location saved."}
                    </span>

                    <button
                        type="button"
                        className="primary-button"
                        onClick={handleSave}
                        disabled={!position || isSaving || !hasUnsavedChanges}
                    >
                        {isSaving ? "Saving..." : "Save location"}
                    </button>
                </div>
            </div>
        </div>
    );
}
