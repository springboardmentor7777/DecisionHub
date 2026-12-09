import axios from "axios";

const api = axios.create({
    // VITE_API_URL is set in .env (and .env.local for overrides).
    // The fallback prevents a silent undefined-baseURL bug if the file is missing.
    baseURL: import.meta.env.VITE_API_URL ?? "http://localhost:8081",
});

// Attach the JWT (if present) to every request
api.interceptors.request.use((config) => {
    const token = sessionStorage.getItem("token");
    if (token) config.headers.Authorization = `Bearer ${token}`;
    return config;
});

// Clear stale auth state when a protected API returns 401 Unauthorized
api.interceptors.response.use(
    (response) => response,
    (error) => {
        const status = error.response?.status;
        const url = error.config?.url || "";
        const isAuthEndpoint = url.includes("/api/auth/login") || url.includes("/api/auth/register");
        if (status === 401 && !isAuthEndpoint && sessionStorage.getItem("token")) {
            sessionStorage.removeItem("token");
            sessionStorage.removeItem("dh_user");
            if (window.location.pathname !== "/login") {
                window.location.assign("/login");
            }
        }
        return Promise.reject(error);
    }
);

export default api;