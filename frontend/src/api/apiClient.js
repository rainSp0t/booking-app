import axios from "axios";

const apiClient = axios.create({
    baseURL: "https://localhost:7011/api"
});

/*
 * Sent when the server rejects the saved login (for example it expired).
 * AuthContext listens for it and logs the user out.
 */
export const AUTH_EXPIRED_EVENT = "auth-expired";

apiClient.interceptors.request.use(
    (config) => {
        const token = localStorage.getItem("token");

        if (token) {
            config.headers.Authorization = `Bearer ${token}`;
        }

        return config;
    },
    (error) => {
        return Promise.reject(error);
    }
);

apiClient.interceptors.response.use(
    (response) => response,
    (error) => {
        const response = error.response;
        const sentLogin = Boolean(error.config?.headers?.Authorization);

        // An invalid or expired login comes back as 401 with an empty
        // body. Other 401s carry a message (e.g. "You do not own this
        // venue.") and must NOT log the user out.
        const hasNoBody =
            response?.data === undefined ||
            response?.data === null ||
            response?.data === "";

        if (response?.status === 401 && sentLogin && hasNoBody) {
            window.dispatchEvent(new Event(AUTH_EXPIRED_EVENT));
        }

        return Promise.reject(error);
    }
);

export default apiClient;
