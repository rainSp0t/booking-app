import { useEffect, useState } from "react";
import { useLocation, useNavigate, useParams } from "react-router-dom";
import {
    acceptInvitation,
    declineInvitation,
    getBookingSession,
    getErrorMessage,
    invitePlayer,
    leaveBooking,
    notifyInvitationsChanged,
    removeParticipant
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

function fullName(participant) {
    return `${participant.firstName} ${participant.lastName}`.trim();
}

const statusLabels = {
    Declined: "Declined",
    Withdrawn: "Left the session",
    Revoked: "Removed by host",
    Cancelled: "Cancelled"
};

export default function BookingDetails() {
    const { id } = useParams();
    const navigate = useNavigate();
    const location = useLocation();

    const [session, setSession] = useState(null);
    const [loadError, setLoadError] = useState("");
    const [actionError, setActionError] = useState("");
    const [notice, setNotice] = useState(
        location.state?.justBooked
            ? "Booking confirmed! Invite other players to fill your session."
            : ""
    );
    const [email, setEmail] = useState("");
    const [busy, setBusy] = useState(false);

    // Initial load (and reload if the URL's booking id changes).
    useEffect(() => {
        let isCurrent = true;

        async function loadInitialSession() {
            try {
                const data = await getBookingSession(id);

                if (isCurrent) {
                    setSession(data);
                }
            } catch (error) {
                console.error("Failed to load booking session:", error);

                if (isCurrent) {
                    setLoadError(
                        getErrorMessage(error, "Failed to load this booking.")
                    );
                }
            }
        }

        loadInitialSession();

        return () => {
            isCurrent = false;
        };
    }, [id]);

    // Refresh after an action, so the page always reflects the server.
    async function loadSession() {
        try {
            const data = await getBookingSession(id);

            setSession(data);
        } catch (error) {
            console.error("Failed to refresh booking session:", error);

            // No longer allowed to see this session (e.g. the host removed
            // you): show that instead of leaving out-of-date data on screen.
            const status = error.response?.status;

            if (status === 403 || status === 404) {
                setLoadError(
                    getErrorMessage(error, "This booking is no longer available.")
                );
            }
        }
    }

    /*
     * Runs an action (invite, remove, leave...), shows its result and
     * reloads the session so the page always reflects the server.
     */
    async function runAction(action, successMessage, fallbackError) {
        setActionError("");
        setNotice("");
        setBusy(true);

        try {
            await action();

            setNotice(successMessage);

            await loadSession();

            return true;
        } catch (error) {
            console.error(fallbackError, error);

            setActionError(getErrorMessage(error, fallbackError));

            // The session may have changed (e.g. filled up): refresh it.
            await loadSession();

            return false;
        } finally {
            setBusy(false);
        }
    }

    async function handleInvite(event) {
        event.preventDefault();

        const trimmedEmail = email.trim();

        if (!trimmedEmail) {
            setActionError("Please enter an email address.");
            return;
        }

        const succeeded = await runAction(
            () => invitePlayer(id, trimmedEmail),
            `Invitation sent to ${trimmedEmail}.`,
            "Failed to send invitation."
        );

        if (succeeded) {
            setEmail("");
        }
    }

    function handleReinvite(participant) {
        runAction(
            () => invitePlayer(id, participant.email),
            `${fullName(participant)} has been invited again.`,
            "Failed to send invitation."
        );
    }

    function handleRemove(participant, isPending) {
        const confirmed = window.confirm(
            isPending
                ? `Cancel the invitation for ${fullName(participant)}?`
                : `Remove ${fullName(participant)} from this session?`
        );

        if (!confirmed) {
            return;
        }

        runAction(
            () => removeParticipant(id, participant.id),
            isPending
                ? "Invitation cancelled."
                : `${fullName(participant)} was removed from the session.`,
            "Failed to update the session."
        );
    }

    async function handleLeave() {
        const confirmed = window.confirm(
            "Leave this session? Your slot will be given up."
        );

        if (!confirmed) {
            return;
        }

        setActionError("");
        setBusy(true);

        try {
            await leaveBooking(id);

            // After leaving you are no longer part of this session.
            navigate("/my-bookings", { replace: true });
        } catch (error) {
            console.error("Failed to leave the session.", error);

            setActionError(
                getErrorMessage(error, "Failed to leave the session.")
            );

            setBusy(false);
        }
    }

    function handleAccept() {
        runAction(
            async () => {
                await acceptInvitation(session.myParticipantId);

                notifyInvitationsChanged();
            },
            "You have joined the session.",
            "Failed to accept the invitation."
        );
    }

    async function handleDecline() {
        setActionError("");
        setBusy(true);

        try {
            await declineInvitation(session.myParticipantId);

            notifyInvitationsChanged();

            // After declining you are no longer part of this session,
            // so return to the invitations list.
            navigate("/invitations", {
                replace: true,
                state: { notice: "Invitation declined." }
            });
        } catch (error) {
            console.error("Failed to decline the invitation.", error);

            setActionError(
                getErrorMessage(error, "Failed to decline the invitation.")
            );

            setBusy(false);
        }
    }

    if (loadError) {
        return (
            <div className="booking-details-page">
                <button
                    type="button"
                    className="back-button"
                    onClick={() => navigate("/my-bookings")}
                >
                    ← Back to My Bookings
                </button>

                <p className="error-message">{loadError}</p>
            </div>
        );
    }

    if (!session) {
        return <p>Loading booking...</p>;
    }

    const isCancelled = session.status === "Cancelled";
    const hasStarted = new Date(session.startTime) <= new Date();
    const isOpen = !isCancelled && !hasStarted;

    const accepted = session.participants.filter(
        (p) => p.status === "Accepted"
    );
    const pending = session.participants.filter(
        (p) => p.status === "Pending"
    );
    const history = session.participants.filter(
        (p) => p.status !== "Accepted" && p.status !== "Pending"
    );

    const openSlots = Math.max(0, session.maxPlayers - accepted.length);
    const pendingCapReached = session.pendingCount >= session.maxPendingInvites;

    const canInvite =
        session.isHost && isOpen && !session.isFull && !pendingCapReached;

    const isPendingInvitee =
        !session.isHost && session.myStatus === "Pending";
    const isJoinedGuest =
        !session.isHost && session.myStatus === "Accepted";

    let inviteHelp = `${session.pendingCount} of ${session.maxPendingInvites} pending invitations used. Invited players don't take a slot until they accept.`;

    if (session.isFull) {
        inviteHelp = "The session is full. Remove a player to invite someone else.";
    } else if (pendingCapReached) {
        inviteHelp = `You have reached the limit of ${session.maxPendingInvites} pending invitations.`;
    }

    return (
        <div className="booking-details-page">
            <button
                type="button"
                className="back-button"
                onClick={() => navigate("/my-bookings")}
            >
                ← Back to My Bookings
            </button>

            <header className="page-header booking-details-header">
                <div>
                    <h1>{session.venueName}</h1>

                    {session.slots?.length > 1 ? (
                        <>
                            <p>
                                {formatDate(session.startTime)} ·{" "}
                                {session.slots.length} slots
                            </p>

                            <BookingSlotList slots={session.slots} />
                        </>
                    ) : (
                        <p>
                            {session.courtName} · {formatDate(session.startTime)}
                            {" · "}
                            {formatTime(session.startTime)}
                            {" – "}
                            {formatTime(session.endTime)}
                        </p>
                    )}
                </div>

                <span
                    className={`booking-status ${
                        isCancelled ? "cancelled" : "confirmed"
                    }`}
                >
                    {isCancelled
                        ? "Cancelled"
                        : hasStarted
                            ? "Started"
                            : "Confirmed"}
                </span>
            </header>

            {notice && (
                <p className="session-notice" role="status">
                    {notice}
                </p>
            )}

            {actionError && (
                <p className="form-error session-error" role="alert">
                    {actionError}
                </p>
            )}

            {isCancelled && (
                <p className="booking-empty">
                    This booking has been cancelled.
                </p>
            )}

            {isPendingInvitee && isOpen && (
                <section className="session-card session-invite-banner">
                    <div>
                        <h2>You&apos;re invited</h2>

                        <p>
                            {session.isFull
                                ? "This session is currently full. You can accept if a slot frees up."
                                : `${openSlots} of ${session.maxPlayers} slots are still open.`}
                        </p>
                    </div>

                    <div className="session-actions">
                        <button
                            type="button"
                            className="secondary-button"
                            onClick={handleDecline}
                            disabled={busy}
                        >
                            Decline
                        </button>

                        <button
                            type="button"
                            className="primary-button"
                            onClick={handleAccept}
                            disabled={busy || session.isFull}
                        >
                            Accept
                        </button>
                    </div>
                </section>
            )}

            <section className="session-card">
                <div className="session-card-header">
                    <h2>Players</h2>

                    <span className="session-count">
                        {accepted.length} / {session.maxPlayers} joined
                    </span>
                </div>

                <div className="player-slots">
                    {Array.from(
                        { length: session.maxPlayers },
                        (_, index) => {
                            const player = accepted[index];

                            if (!player) {
                                return (
                                    <div
                                        key={`open-${index}`}
                                        className="player-slot open"
                                    >
                                        <span className="player-slot-number">
                                            {index + 1}
                                        </span>

                                        <span>Open slot</span>
                                    </div>
                                );
                            }

                            return (
                                <div
                                    key={player.id}
                                    className="player-slot filled"
                                >
                                    <span className="player-slot-number">
                                        {index + 1}
                                    </span>

                                    <div className="player-slot-info">
                                        <strong>{fullName(player)}</strong>

                                        {player.isHost && (
                                            <span className="player-tag">
                                                Host
                                            </span>
                                        )}

                                        {player.email && (
                                            <span className="player-email">
                                                {player.email}
                                            </span>
                                        )}
                                    </div>

                                    {session.isHost &&
                                        !player.isHost &&
                                        isOpen && (
                                            <button
                                                type="button"
                                                className="link-button"
                                                onClick={() =>
                                                    handleRemove(player, false)
                                                }
                                                disabled={busy}
                                            >
                                                Remove
                                            </button>
                                        )}
                                </div>
                            );
                        }
                    )}
                </div>

                {isJoinedGuest && isOpen && (
                    <div className="session-actions">
                        <button
                            type="button"
                            className="secondary-button"
                            onClick={handleLeave}
                            disabled={busy}
                        >
                            Leave session
                        </button>
                    </div>
                )}
            </section>

            {session.isHost && isOpen && (
                <section className="session-card">
                    <div className="session-card-header">
                        <h2>Invite a player</h2>
                    </div>

                    <form className="invite-form" onSubmit={handleInvite}>
                        <input
                            type="email"
                            placeholder="Player's BookingApp email"
                            aria-label="Player's email address"
                            value={email}
                            onChange={(event) => setEmail(event.target.value)}
                            disabled={!canInvite || busy}
                        />

                        <button
                            type="submit"
                            className="primary-button"
                            disabled={!canInvite || busy}
                        >
                            {busy ? "Sending..." : "Send invite"}
                        </button>
                    </form>

                    <p className="form-help">{inviteHelp}</p>
                </section>
            )}

            {pending.length > 0 && (
                <section className="session-card">
                    <div className="session-card-header">
                        <h2>Pending invitations</h2>

                        <span className="session-count">
                            {pending.length}
                        </span>
                    </div>

                    <ul className="participant-list">
                        {pending.map((participant) => (
                            <li key={participant.id}>
                                <div>
                                    <strong>{fullName(participant)}</strong>

                                    {participant.email && (
                                        <span className="player-email">
                                            {participant.email}
                                        </span>
                                    )}
                                </div>

                                <span className="participant-status pending">
                                    Awaiting reply
                                </span>

                                {session.isHost && isOpen && (
                                    <button
                                        type="button"
                                        className="link-button"
                                        onClick={() =>
                                            handleRemove(participant, true)
                                        }
                                        disabled={busy}
                                    >
                                        Cancel invite
                                    </button>
                                )}
                            </li>
                        ))}
                    </ul>
                </section>
            )}

            {session.isHost && history.length > 0 && (
                <section className="session-card">
                    <div className="session-card-header">
                        <h2>Previous invitations</h2>
                    </div>

                    <ul className="participant-list">
                        {history.map((participant) => (
                            <li key={participant.id}>
                                <div>
                                    <strong>{fullName(participant)}</strong>

                                    <span className="player-email">
                                        {participant.email}
                                    </span>
                                </div>

                                <span className="participant-status">
                                    {statusLabels[participant.status] ??
                                        participant.status}
                                </span>

                                {isOpen && participant.status !== "Cancelled" && (
                                    <button
                                        type="button"
                                        className="link-button"
                                        onClick={() =>
                                            handleReinvite(participant)
                                        }
                                        disabled={!canInvite || busy}
                                    >
                                        Invite again
                                    </button>
                                )}
                            </li>
                        ))}
                    </ul>
                </section>
            )}
        </div>
    );
}
