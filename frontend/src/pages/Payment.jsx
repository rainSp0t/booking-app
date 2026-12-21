import { useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { createBooking } from "../services/bookingService";
import { getErrorMessage } from "../services/invitationService";
import BookingSlotList from "../components/BookingSlotList";
import {
    maxConcurrentCourts,
    PLAYERS_PER_COURT
} from "../utils/bookingSlots";

function formatDate(dateString) {
    return new Date(dateString).toLocaleDateString(undefined, {
        weekday: "long",
        day: "numeric",
        month: "long",
        year: "numeric"
    });
}

export default function Payment() {
    const navigate = useNavigate();
    const location = useLocation();

    // The slots chosen on the venue page (1 to 3, same day).
    const { venueName, slots = [] } = location.state || {};

    const [paymentMethod, setPaymentMethod] = useState("");
    const [error, setError] = useState("");
    const [isSubmitting, setIsSubmitting] = useState(false);

    if (slots.length === 0) {
        return (
            <div className="payment-page">
                <h1>Payment</h1>
                <p>No booking details were provided.</p>

                <button
                    type="button"
                    className="secondary-button"
                    onClick={() => navigate("/")}
                >
                    Back to Venues
                </button>
            </div>
        );
    }

    async function handleConfirmBooking() {
        if (!paymentMethod) {
            setError("Please select a payment method.");
            return;
        }

        setError("");
        setIsSubmitting(true);

        try {
            const booking = await createBooking(slots);

            // Go to the new session so the player can invite others.
            navigate(`/bookings/${booking.id}`, {
                replace: true,
                state: {
                    justBooked: true
                }
            });
        } catch (error) {
            console.error(
                "Failed to create booking:",
                error
            );

            setError(
                getErrorMessage(error, "Failed to create booking.")
            );
        } finally {
            setIsSubmitting(false);
        }
    }

    return (
        <div className="payment-page">
            <button
                type="button"
                className="back-button"
                onClick={() => navigate(-1)}
            >
                ← Back
            </button>

            <header className="payment-header">
                <h1>Payment</h1>

                <p>
                    Complete your payment selection to confirm
                    your booking.
                </p>
            </header>

            <div className="payment-layout">
                <section className="payment-card">
                    <h2>Booking Summary</h2>

                    <div className="payment-summary-row">
                        <span>Venue</span>
                        <strong>{venueName}</strong>
                    </div>

                    <div className="payment-summary-row">
                        <span>Date</span>
                        <strong>{formatDate(slots[0].startTime)}</strong>
                    </div>

                    <div className="payment-summary-row">
                        <span>Players</span>
                        <strong>
                            Up to{" "}
                            {maxConcurrentCourts(slots) * PLAYERS_PER_COURT}
                        </strong>
                    </div>

                    <div className="payment-summary-slots">
                        <span>
                            {slots.length === 1
                                ? "Court and time"
                                : `${slots.length} courts and times`}
                        </span>

                        <BookingSlotList slots={slots} />
                    </div>
                </section>

                <section className="payment-card">
                    <h2>Payment Method</h2>

                    <p className="payment-placeholder">
                        Payment processing will be implemented
                        later. For now, select an option to
                        continue with the booking flow.
                    </p>

                    <div className="payment-options">
                        <label
                            className={
                                paymentMethod === "card"
                                    ? "payment-option selected"
                                    : "payment-option"
                            }
                        >
                            <input
                                type="radio"
                                name="paymentMethod"
                                value="card"
                                checked={
                                    paymentMethod === "card"
                                }
                                onChange={(event) =>
                                    setPaymentMethod(
                                        event.target.value
                                    )
                                }
                            />

                            <span>
                                Credit / Debit Card
                            </span>
                        </label>

                        <label
                            className={
                                paymentMethod === "online"
                                    ? "payment-option selected"
                                    : "payment-option"
                            }
                        >
                            <input
                                type="radio"
                                name="paymentMethod"
                                value="online"
                                checked={
                                    paymentMethod === "online"
                                }
                                onChange={(event) =>
                                    setPaymentMethod(
                                        event.target.value
                                    )
                                }
                            />

                            <span>
                                Online Payment
                            </span>
                        </label>
                    </div>

                    {error && (
                        <div className="form-error">
                            {error}
                        </div>
                    )}

                    <button
                        type="button"
                        className="primary-button"
                        onClick={handleConfirmBooking}
                        disabled={isSubmitting}
                    >
                        {isSubmitting
                            ? "Confirming..."
                            : "Confirm Booking"}
                    </button>
                </section>
            </div>
        </div>
    );
}