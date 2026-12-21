import { useEffect, useState } from "react";
import { NavLink, useLocation } from "react-router-dom";
import {
    acceptInvitation,
    declineInvitation,
    getErrorMessage,
    getMyInvitations,
    notifyInvitationsChanged
} from "../services/invitationService";

import BookingSlotList from "../components/BookingSlotList";
function formatDate(dateString) {
    return new Date(dateString).toLocaleDateString(undefined, {
        weekday: "long",
        day: "numeric",
        month: "long",
        year: "numeric"
    });
}

function formatTime(dateString) {
    return new Date(dateString).toLocaleTimeString([], {
        hour: "2-digit",
        minute: "2-digit"
    });
}

function InvitationCard({ invitation, onRespond, respondingId }) {
    const isResponding = respondingId === invitation.id;

    return (
        <article className="booking-card">
            <div className="booking-card-header">
                <div>
                    <h3>{invitation.venueName}</h3>

                    <p>
                        {invitation.courtName} · Invited by{" "}
                        {invitation.hostName}
                    </p>
                </div>

                <span
                    className={`booking-status ${
                        invitation.isFull ? "cancelled" : "confirmed"
                    }`}
                >
                    {invitation.isFull
                        ? "Session full"
                        : `${invitation.acceptedCount} / ${invitation.maxPlayers} players`}
                </span>
            </div>

            <div className="booking-card-details">
                <div>
                    <span className="booking-detail-label">Date</span>

                    <span>{formatDate(invitation.startTime)}</span>
                </div>

                <div>
                    <span className="booking-detail-label">Time</span>

                    <span>
                        {invitation.slots?.length > 1
                            ? `${invitation.slots.length} slots`
                            : <>
                                {formatTime(invitation.startTime)}
                                {" – "}
                                {formatTime(invitation.endTime)}
                            </>}
                    </span>
                </div>
            </div>

            {/* Bookings with several slots list each court and time. */}
            {invitation.slots?.length > 1 && (
                <BookingSlotList slots={invitation.slots} />
            )}

            <div className="booking-card-actions invitation-actions">
                <NavLink to={`/bookings/${invitation.bookingId}`}>
                    View session
                </NavLink>

                <button
                    type="button"
                    onClick={() => onRespond(invitation, false)}
                    disabled={isResponding}
                >
                    Decline
                </button>

                <button
                    type="button"
                    className="accept-button"
                    onClick={() => onRespond(invitation, true)}
                    disabled={isResponding || invitation.isFull}
                    title={
                        invitation.isFull
                            ? "You can accept if a slot frees up."
                            : undefined
                    }
                >
                    {isResponding ? "Please wait..." : "Accept"}
                </button>
            </div>
        </article>
    );
}

export default function Invitations() {
    const [invitations, setInvitations] = useState([]);
    const [isLoading, setIsLoading] = useState(true);
    const [error, setError] = useState("");
    // A page that sends you here (e.g. after declining) can pass a notice.
    const location = useLocation();
    const [notice, setNotice] = useState(location.state?.notice ?? "");
    const [respondingId, setRespondingId] = useState(null);

    async function loadInvitations() {
        try {
            const data = await getMyInvitations();

            setInvitations(data);
        } catch (error) {
            console.error("Failed to load invitations:", error);

            setError("Failed to load invitations.");
        } finally {
            setIsLoading(false);
        }
    }

    useEffect(() => {
        let isCurrent = true;

        async function loadInitialInvitations() {
            try {
                const data = await getMyInvitations();

                if (isCurrent) {
                    setInvitations(data);
                }
            } catch (error) {
                console.error("Failed to load invitations:", error);

                if (isCurrent) {
                    setError("Failed to load invitations.");
                }
            } finally {
                if (isCurrent) {
                    setIsLoading(false);
                }
            }
        }

        loadInitialInvitations();

        return () => {
            isCurrent = false;
        };
    }, []);

    async function handleRespond(invitation, accept) {
        setError("");
        setNotice("");
        setRespondingId(invitation.id);

        try {
            if (accept) {
                await acceptInvitation(invitation.id);

                setNotice(
                    `You joined the session at ${invitation.venueName}. It now appears in My Bookings.`
                );
            } else {
                await declineInvitation(invitation.id);

                setNotice("Invitation declined.");
            }

            notifyInvitationsChanged();
        } catch (error) {
            console.error("Failed to respond to invitation:", error);

            // e.g. 409 "Sorry, this session is full..."
            setError(
                getErrorMessage(error, "Failed to respond to the invitation.")
            );
        } finally {
            setRespondingId(null);

            // Always refresh: slots may have filled or freed up meanwhile.
            await loadInvitations();
        }
    }

    return (
        <div className="my-bookings-page">
            <header className="page-header">
                <h1>Invitations</h1>

                <p>
                    Sessions other players have invited you to. Slots are
                    first come, first served.
                </p>
            </header>

            {notice && (
                <p className="session-notice" role="status">
                    {notice}
                </p>
            )}

            {error && (
                <p className="form-error session-error" role="alert">
                    {error}
                </p>
            )}

            {isLoading ? (
                <p>Loading invitations...</p>
            ) : invitations.length === 0 ? (
                <p className="booking-empty">
                    You don&apos;t have any pending invitations.
                </p>
            ) : (
                <div className="bookings-list">
                    {invitations.map((invitation) => (
                        <InvitationCard
                            key={invitation.id}
                            invitation={invitation}
                            onRespond={handleRespond}
                            respondingId={respondingId}
                        />
                    ))}
                </div>
            )}
        </div>
    );
}
