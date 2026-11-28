import { useEffect, useState } from "react";
import { NavLink, useLocation } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import {
    getMyInvitations,
    INVITATIONS_CHANGED_EVENT
} from "../services/invitationService";

/*
 * isOpen:     on small screens, whether the slide-out menu is showing.
 * onNavigate: called when a link is used, so the mobile menu can close.
 */
export default function Navbar({ isOpen = false, onNavigate }) {
    const { isAuthenticated, role, logout } = useAuth();
    const location = useLocation();

    const [invitationCount, setInvitationCount] = useState(0);

    /*
     * Refresh the pending-invitation badge whenever the page changes,
     * or when a page reports that invitations changed (accept/decline).
     * There is no live push from the server, so this is a simple
     * "check when something happens" approach.
     */
    useEffect(() => {
        if (!isAuthenticated) {
            return undefined;
        }

        let isCurrent = true;

        async function loadCount() {
            try {
                const invitations = await getMyInvitations();

                if (isCurrent) {
                    setInvitationCount(invitations.length);
                }
            } catch (error) {
                // The badge is optional: never break the sidebar over it.
                console.error("Failed to load invitation count:", error);
            }
        }

        loadCount();

        window.addEventListener(INVITATIONS_CHANGED_EVENT, loadCount);

        return () => {
            isCurrent = false;
            window.removeEventListener(INVITATIONS_CHANGED_EVENT, loadCount);
        };
    }, [isAuthenticated, location.pathname]);

    function getNavClass({ isActive }) {
        return isActive
            ? "sidebar-link active"
            : "sidebar-link";
    }

    return (
        <aside
            id="app-sidebar"
            className={`sidebar ${isOpen ? "open" : ""}`}
            aria-label="Main navigation"
        >
            <div className="sidebar-brand">
                <NavLink to="/" onClick={onNavigate}>
                    Booking App
                </NavLink>
            </div>

            <nav className="sidebar-nav">
                <NavLink to="/" className={getNavClass} onClick={onNavigate}>
                    Venues
                </NavLink>

                {isAuthenticated && (
                    <NavLink
                        to="/my-bookings"
                        className={getNavClass}
                        onClick={onNavigate}
                    >
                        My Bookings
                    </NavLink>
                )}

                {isAuthenticated && (
                    <NavLink
                        to="/invitations"
                        className={getNavClass}
                        onClick={onNavigate}
                    >
                        Invitations

                        {invitationCount > 0 && (
                            <span
                                className="sidebar-badge"
                                aria-label={`${invitationCount} pending`}
                            >
                                {invitationCount}
                            </span>
                        )}
                    </NavLink>
                )}

                {isAuthenticated && role === "VenueOwner" && (
                    <>
                        <div className="sidebar-section-title">
                            Venue Management
                        </div>

                        <NavLink
                            to="/venue-owner"
                            className={getNavClass}
                            onClick={onNavigate}
                        >
                            My Venues
                        </NavLink>
                    </>
                )}
            </nav>

            <div className="sidebar-bottom">
                {!isAuthenticated ? (
                    <>
                        <NavLink
                            to="/login"
                            className={getNavClass}
                            onClick={onNavigate}
                        >
                            Login
                        </NavLink>

                        <NavLink
                            to="/register"
                            className={getNavClass}
                            onClick={onNavigate}
                        >
                            Register
                        </NavLink>
                    </>
                ) : (
                    <button
                        type="button"
                        onClick={() => {
                            onNavigate?.();
                            logout();
                        }}
                    >
                        Logout
                    </button>
                )}
            </div>
        </aside>
    );
}
