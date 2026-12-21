/*
 * Helpers for bookings made of several court/time slots.
 * The rules mirror the backend (BookingSessionRules.cs).
 */

// Most slots one booking can include.
export const MAX_SLOTS_PER_BOOKING = 3;

// Players allowed per court booked at the same time.
export const PLAYERS_PER_COURT = 4;

// Same slot = same court and same start time.
export function isSameSlot(a, b) {
    return a.courtId === b.courtId && a.startTime === b.startTime;
}

// Time order, then court name, the same order the backend uses.
export function sortSlots(slots) {
    return [...slots].sort((a, b) => {
        const byTime = new Date(a.startTime) - new Date(b.startTime);

        return byTime !== 0
            ? byTime
            : String(a.courtName).localeCompare(String(b.courtName));
    });
}

/*
 * The most different courts used at the same moment. Capacity is
 * 4 players per court at once: 6pm on two courts = 8 players,
 * 6pm and 7pm on one court = 4 players.
 */
export function maxConcurrentCourts(slots) {
    if (slots.length === 0) {
        return 1;
    }

    return Math.max(
        ...slots.map((slot) => {
            const start = new Date(slot.startTime);
            const end = new Date(slot.endTime);

            const courtsAtThatTime = new Set(
                slots
                    .filter(
                        (other) =>
                            new Date(other.startTime) < end &&
                            new Date(other.endTime) > start
                    )
                    .map((other) => other.courtId)
            );

            return courtsAtThatTime.size;
        })
    );
}

export function formatSlotTime(slot) {
    const options = { hour: "numeric", minute: "2-digit" };

    return (
        new Date(slot.startTime).toLocaleTimeString([], options) +
        " – " +
        new Date(slot.endTime).toLocaleTimeString([], options)
    );
}
