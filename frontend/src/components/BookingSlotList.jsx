import { formatSlotTime } from "../utils/bookingSlots";

/*
 * Lists a booking's court/time slots, e.g.
 *   Court 1   6:00 PM – 7:00 PM
 *   Court 2   6:00 PM – 7:00 PM
 *
 * onRemove is optional: when given, each slot gets a remove button
 * (used while choosing slots on the venue page).
 */
export default function BookingSlotList({ slots, onRemove }) {
    if (!slots || slots.length === 0) {
        return null;
    }

    return (
        <ul className="slot-list">
            {slots.map((slot) => (
                <li key={`${slot.courtId}-${slot.startTime}`}>
                    <span className="slot-list-court">{slot.courtName}</span>

                    <span className="slot-list-time">
                        {formatSlotTime(slot)}
                    </span>

                    {onRemove && (
                        <button
                            type="button"
                            className="slot-list-remove"
                            onClick={() => onRemove(slot)}
                            aria-label={`Remove ${slot.courtName} at ${formatSlotTime(slot)}`}
                        >
                            Remove
                        </button>
                    )}
                </li>
            ))}
        </ul>
    );
}
