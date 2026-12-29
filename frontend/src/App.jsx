import {
    BrowserRouter,
    Routes,
    Route,
    Navigate,
    Outlet,
    useLocation
} from 'react-router-dom'

import { DecisionProvider } from './context/DecisionContext'
import { AuthProvider, useAuth } from './context/AuthContext'

import Discussion from './pages/Discussion'
import Moderation from './pages/Moderation'
import AdminLogs from './pages/AdminLogs'
import Home from './pages/Home'
import Login from './pages/Login'
import Register from './pages/Register'
import Dashboard from './pages/Dashboard'
import DecisionBoard from './pages/DecisionBoard'
import Voting from './pages/Voting'
import OptionComparison from './pages/OptionComparison'
import Communities from './pages/Communities'
import Notifications from './pages/Notifications'
import NotificationBell from './components/NotificationBell'

// Protected Routes
function ProtectedRoute() {
    const { isAuthenticated } = useAuth()
    const { pathname } = useLocation()

    if (!isAuthenticated) {
        return <Navigate to="/login" replace />
    }

    return (
        <DecisionProvider>
            <Outlet />
            {/* The dashboard and System Logs have their own bell in the header. */}
            {!/^\/(dashboard|admin\/logs|notifications)(\/|$)/.test(pathname) &&
                <NotificationBell key={pathname} floating />}
        </DecisionProvider>
    )
}

function App() {
    return (
        <AuthProvider>
            <BrowserRouter>
                <Routes>

                    {/* Public Pages */}
                    <Route path="/" element={<Home />} />
                    <Route path="/login" element={<Login />} />
                    <Route path="/register" element={<Register />} />

                    {/* Protected Pages */}
                    <Route element={<ProtectedRoute />}>

                        {/* Dashboard and its sections */}
                        <Route
                            path="/dashboard"
                            element={<Dashboard />}
                        />

                        <Route
                            path="/dashboard/:section"
                            element={<Dashboard />}
                        />

                        <Route path="/discussion/:id" element={<Discussion />} />
                        <Route path="/moderation" element={<Moderation />} />
                        <Route path="/admin/logs" element={<AdminLogs />} />

                        {/* Milestone 2 Modules */}
                        <Route
                            path="/decisions"
                            element={<DecisionBoard />}
                        />

                        <Route
                            path="/voting"
                            element={<Voting />}
                        />

                        <Route
                            path="/compare"
                            element={<OptionComparison />}
                        />

                        <Route
                            path="/communities"
                            element={<Communities />}
                        />

                        <Route
                            path="/notifications"
                            element={<Notifications />}
                        />

                    </Route>

                    {/* Invalid URL */}
                    <Route
                        path="*"
                        element={<Navigate to="/" replace />}
                    />

                </Routes>
            </BrowserRouter>
        </AuthProvider>
    )
}

export default App