/*
 * Wraps the browser's built-in Geolocation API. No external services are
 * used: the browser itself works out the position and shows its own
 * permission prompt the first time.
 *
 * Geolocation only works in a "secure context": HTTPS in production,
 * or http://localhost during development.
 */

export function isGeolocationAvailable() {
    return window.isSecureContext && "geolocation" in navigator;
}

/*
 * Asks the browser for the current position and resolves with
 * { latitude, longitude }, rounded to 3 decimal places (about 110 m).
 * That is precise enough for "2.4 km away" while not sharing the
 * player's exact position with our server.
 *
 * Rejects with a GeolocationPositionError (code 1 = denied,
 * 2 = unavailable, 3 = timeout) if the position can't be obtained.
 */
export function getCurrentPosition() {
    return new Promise((resolve, reject) => {
        navigator.geolocation.getCurrentPosition(
            (position) => {
                resolve({
                    latitude: roundCoordinate(position.coords.latitude),
                    longitude: roundCoordinate(position.coords.longitude)
                });
            },
            reject,
            {
                // Approximate (Wi-Fi/network) location is enough here and
                // is faster and lighter on battery than GPS.
                enableHighAccuracy: false,

                // Give up after 10 seconds rather than waiting forever.
                timeout: 10000,

                // Reuse a position the browser found in the last 5 minutes.
                maximumAge: 5 * 60 * 1000
            }
        );
    });
}

/*
 * Turns a geolocation error into a message a player can act on.
 */
export function getLocationErrorMessage(error) {
    switch (error?.code) {
        case 1:
            return "Location access was denied. You can allow it in your " +
                "browser's site settings and try again.";
        case 2:
            return "Your location couldn't be determined right now. " +
                "Please try again later.";
        case 3:
            return "Finding your location took too long. Please try again.";
        default:
            return "Your location couldn't be determined. Please try again.";
    }
}

function roundCoordinate(value) {
    return Math.round(value * 1000) / 1000;
}
