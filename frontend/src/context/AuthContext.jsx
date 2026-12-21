import { createContext, useContext, useEffect, useState } from "react";
import { AUTH_EXPIRED_EVENT } from "../api/apiClient";

const AuthContext = createContext(null);

const TOKEN_KEY = "token";

const ROLE_CLAIM =
    "http://schemas.microsoft.com/ws/2008/06/identity/claims/role";

/*
 * A login token (JWT) has three parts separated by dots; the middle part
 * holds readable details such as the role and when it expires ("exp",
 * in seconds). Decoding it here is only for the user interface: the
 * server checks the token's signature on every request.
 */
function getTokenPayload(token) {
    if (!token) {
        return null;
    }

    try {
        const base64 = token.split(".")[1]
            .replace(/-/g, "+")
            .replace(/_/g, "/");

        return JSON.parse(atob(base64));
    } catch {
        return null;
    }
}

function getRoleFromToken(token) {
    return getTokenPayload(token)?.[ROLE_CLAIM] ?? null;
}

// When the token expires, in milliseconds, or null if unknown.
function getExpiryTime(token) {
    const exp = getTokenPayload(token)?.exp;

    return typeof exp === "number" ? exp * 1000 : null;
}

function isTokenExpired(token) {
    const expiry = getExpiryTime(token);

    return expiry !== null && expiry <= Date.now();
}

/*
 * Reads the saved login when the app starts. A login that has already
 * expired is thrown away, and remembered as "expired" so the login page
 * can explain why the user has to log in again.
 */
function readStoredSession() {
    const token = localStorage.getItem(TOKEN_KEY);

    if (token && isTokenExpired(token)) {
        localStorage.removeItem(TOKEN_KEY);

        return { token: null, expired: true };
    }

    return { token, expired: false };
}


export function AuthProvider({ children }) {
    const [session, setSession] = useState(readStoredSession);

    const token = session.token;
    const role = getRoleFromToken(token);

    function loginUser(newToken) {
        localStorage.setItem(TOKEN_KEY, newToken);
        setSession({ token: newToken, expired: false });
    }

    function logout() {
        localStorage.removeItem(TOKEN_KEY);
        setSession({ token: null, expired: false });
    }

    useEffect(() => {
        if (!token) {
            return undefined;
        }

        function expireSession() {
            localStorage.removeItem(TOKEN_KEY);
            setSession({ token: null, expired: true });
        }

        // Log out automatically the moment the login expires.
        const expiry = getExpiryTime(token);

        const timer = expiry === null
            ? null
            : setTimeout(expireSession, Math.max(0, expiry - Date.now()));

        // Also log out if the server rejects the login anyway (for
        // example the computer was asleep when the timer was due).
        window.addEventListener(AUTH_EXPIRED_EVENT, expireSession);

        return () => {
            if (timer) {
                clearTimeout(timer);
            }

            window.removeEventListener(AUTH_EXPIRED_EVENT, expireSession);
        };
    }, [token]);

    const isAuthenticated = !!token;

    return (
        <AuthContext.Provider
            value={{
                token,
                role,
                isAuthenticated,
                // True after a login ran out, until the user logs in again.
                sessionExpired: session.expired,
                loginUser,
                logout
            }}
        >
            {children}
        </AuthContext.Provider>
    );
}

export function useAuth() {
    return useContext(AuthContext);
}
