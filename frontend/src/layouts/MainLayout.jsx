import { useEffect, useState } from "react";
import { Link, Outlet } from "react-router-dom";
import Navbar from "../components/Navbar";

/*
 * Page frame: sidebar navigation plus the page content.
 *
 * On wide screens the sidebar is always visible on the left. On phones
 * and small tablets (768px and below, see index.css) it is hidden behind
 * a menu button in a slim top bar and slides in over the page.
 */
export default function MainLayout() {
    const [isMenuOpen, setIsMenuOpen] = useState(false);

    function closeMenu() {
        setIsMenuOpen(false);
    }

    // While the mobile menu is open: Escape closes it, and the page behind
    // it doesn't scroll.
    useEffect(() => {
        if (!isMenuOpen) {
            return undefined;
        }

        function handleKeyDown(event) {
            if (event.key === "Escape") {
                setIsMenuOpen(false);
            }
        }

        document.addEventListener("keydown", handleKeyDown);
        document.body.classList.add("menu-scroll-lock");

        return () => {
            document.removeEventListener("keydown", handleKeyDown);
            document.body.classList.remove("menu-scroll-lock");
        };
    }, [isMenuOpen]);

    return (
        <div className="app-layout">
            {/* Only shown on small screens (see index.css). */}
            <header className="mobile-topbar">
                <Link to="/" className="mobile-brand" onClick={closeMenu}>
                    Booking App
                </Link>

                <button
                    type="button"
                    className={`mobile-menu-button ${isMenuOpen ? "open" : ""}`}
                    onClick={() => setIsMenuOpen((open) => !open)}
                    aria-label={isMenuOpen ? "Close menu" : "Open menu"}
                    aria-expanded={isMenuOpen}
                    aria-controls="app-sidebar"
                >
                    <span className="hamburger" aria-hidden="true">
                        <span />
                        <span />
                        <span />
                    </span>
                </button>
            </header>

            <Navbar isOpen={isMenuOpen} onNavigate={closeMenu} />

            {/* Tapping outside the open mobile menu closes it. */}
            {isMenuOpen && (
                <div
                    className="sidebar-backdrop"
                    onClick={closeMenu}
                    aria-hidden="true"
                />
            )}

            <main className="main-content">
                <Outlet />
            </main>
        </div>
    );
}
