
import { BrowserRouter, Routes, Route } from 'react-router-dom'
import { DecisionProvider } from './context/DecisionContext'

import Home from './pages/Home'
import Login from './pages/Login'
import Register from './pages/Register'
import Dashboard from './pages/Dashboard'
import DecisionBoard from './pages/DecisionBoard'
import Voting from './pages/Voting'
import OptionComparison from './pages/OptionComparison'
import Communities from './pages/Communities'
import Notifications from './pages/Notifications'

function App() {
    return (
        <DecisionProvider>
            <BrowserRouter>
                <Routes>

                    {/* Public Pages */}
                    <Route path="/" element={<Home />} />
                    <Route path="/login" element={<Login />} />
                    <Route path="/register" element={<Register />} />

                    {/* Dashboard and its sections */}
                    <Route path="/dashboard" element={<Dashboard />} />
                    <Route path="/dashboard/:section" element={<Dashboard />} />

                    {/* Milestone 2 Modules */}
                    <Route path="/decisions" element={<DecisionBoard />} />
                    <Route path="/voting" element={<Voting />} />
                    <Route path="/compare" element={<OptionComparison />} />
                    <Route path="/communities" element={<Communities />} />
                    <Route path="/notifications" element={<Notifications />} />

                </Routes>
            </BrowserRouter>
        </DecisionProvider>
    )
}

export default App
