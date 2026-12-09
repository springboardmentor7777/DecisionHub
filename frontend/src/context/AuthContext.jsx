
import {
    createContext,
    useContext,
    useEffect,
    useState,
} from "react";

import api from "../api/axios.js";

const AuthContext = createContext(null);

// Convert backend user response into frontend user format
function formatUser(data) {
    return {
        id: data.userId,
        name: data.fullName,
        email: data.email,
        role: String(data.role).toLowerCase(),
    };
}

export function AuthProvider({ children }) {
    const [user, setUser] = useState(null);
    const [loading, setLoading] = useState(true);

    // Restore and validate an existing session
    useEffect(() => {
        const restoreSession = async () => {
            const token = sessionStorage.getItem("token");

            if (!token) {
                sessionStorage.removeItem("dh_user");
                setLoading(false);
                return;
            }

            try {
                const { data } = await api.get("/api/auth/me");

                const userData = formatUser(data);

                sessionStorage.setItem(
                    "dh_user",
                    JSON.stringify(userData)
                );

                setUser(userData);
            } catch {
                sessionStorage.removeItem("token");
                sessionStorage.removeItem("dh_user");
                setUser(null);
            } finally {
                setLoading(false);
            }
        };

        restoreSession();
    }, []);

    // Login using Spring Boot API
    const login = async (email, password) => {
        const { data } = await api.post("/api/auth/login", {
            email,
            password,
        });

        if (!data.accessToken) {
            throw new Error("Authentication token was not received.");
        }

        sessionStorage.setItem("token", data.accessToken);

        const userData = formatUser(data);

        sessionStorage.setItem(
            "dh_user",
            JSON.stringify(userData)
        );

        setUser(userData);

        return userData;
    };

    // Logout and clear session
    const logout = () => {
        sessionStorage.removeItem("token");
        sessionStorage.removeItem("dh_user");

        setUser(null);
    };

    return (
        <AuthContext.Provider
            value={{
                user,
                loading,
                login,
                logout,
            }}
        >
            {children}
        </AuthContext.Provider>
    );
}

// eslint-disable-next-line react-refresh/only-export-components
export const useAuth = () => useContext(AuthContext);
