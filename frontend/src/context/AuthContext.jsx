import {
    createContext,
    useContext,
    useState,
    useEffect,
} from 'react'

const AuthContext = createContext(null)

const STORAGE_KEY = 'decisionhub_auth'

// Read JWT expiration time
function getTokenExpiry(token) {
    try {
        const payload = token.split('.')[1]
        const base64 = payload
            .replace(/-/g, '+')
            .replace(/_/g, '/')

        const decoded = JSON.parse(atob(base64))

        return decoded.exp * 1000
    } catch {
        return 0
    }
}

// Restore existing login session
function getStoredSession() {
    try {
        const stored = sessionStorage.getItem(STORAGE_KEY)

        if (!stored) {
            return null
        }

        const session = JSON.parse(stored)
        const expiry = getTokenExpiry(session.token)

        if (
            !session.user ||
            !session.token ||
            !Number.isFinite(expiry) ||
            expiry <= Date.now()
        ) {
            sessionStorage.removeItem(STORAGE_KEY)
            return null
        }

        return session
    } catch {
        return null
    }
}

export function AuthProvider({ children }) {

    const [session, setSession] = useState(getStoredSession)

    const user = session?.user || null
    const token = session?.token || null

    // Store authenticated user information
    const login = (userData, accessToken) => {

        const newSession = {
            user: userData,
            token: accessToken,
        }

        sessionStorage.setItem(
            STORAGE_KEY,
            JSON.stringify(newSession)
        )

        setSession(newSession)
    }

    // Clear authentication information
    const logout = () => {
        sessionStorage.removeItem(STORAGE_KEY)
        setSession(null)
    }

    // Automatically clear expired sessions
    useEffect(() => {

        if (!token) {
            return
        }

        const expiry = getTokenExpiry(token)
        const remainingTime = expiry - Date.now()

        if (
            !Number.isFinite(remainingTime) ||
            remainingTime <= 0
        ) {
            sessionStorage.removeItem(STORAGE_KEY)
            setSession(null)
            return
        }

        const timer = setTimeout(() => {
            sessionStorage.removeItem(STORAGE_KEY)
            setSession(null)
        }, remainingTime)

        return () => clearTimeout(timer)

    }, [token])

    return (
        <AuthContext.Provider
            value={{
                user,
                token,
                isAuthenticated: Boolean(token),
                login,
                logout,
            }}
        >
            {children}
        </AuthContext.Provider>
    )
}

// Custom hook to access authentication context
export function useAuth() {

    const context = useContext(AuthContext)

    if (!context) {
        throw new Error(
            'useAuth must be used inside AuthProvider'
        )
    }

    return context
}