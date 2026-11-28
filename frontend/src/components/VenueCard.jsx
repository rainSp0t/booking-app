import { NavLink } from "react-router-dom";

function formatDistance(distanceKm) {
    if (distanceKm < 0.1) {
        return "Less than 0.1 km away";
    }

    return `${distanceKm.toFixed(1)} km away`;
}

/*
 * distanceKm is optional: it is only passed when venues are being shown
 * nearest-first after the player shared their location.
 */
export default function VenueCard({ venue, distanceKm }) {
    const hasDistance = typeof distanceKm === "number";

    return (
        <article className="venue-card">
            <div className="venue-card-content">
                {hasDistance && (
                    <span className="venue-distance">
                        {formatDistance(distanceKm)}
                    </span>
                )}

                <h2>{venue.name}</h2>

                <p className="venue-card-description">
                    {venue.description}
                </p>

                <p className="venue-card-address">
                    {venue.address}
                </p>

                <div className="venue-card-footer">
                    <span>
                        {venue.bookingDurationMinutes} min bookings
                    </span>

                    <NavLink to={`/venues/${venue.id}`}>
                        View Venue
                    </NavLink>
                </div>
            </div>
        </article>
    );
}
