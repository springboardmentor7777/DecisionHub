import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { AuthProvider, useAuth } from "./context/AuthContext";
import Login from "./pages/Login.jsx";
import Register from "./pages/Register.jsx";
import DashboardLayout from "./components/dashboard/DashboardLayout.jsx";
import UserDashboard from "./pages/dashboard/UserDashboard.jsx";
import AdminDashboard, { AdminUsers, AdminAnalytics, AdminReports } from "./pages/dashboard/AdminDashboard.jsx";
import ModeratorDashboard, { ModeratorFlagged, ModeratorDiscussions, ModeratorDecisions, ModeratorAnalytics } from "./pages/dashboard/ModeratorDashboard.jsx";
import CreateBoard from "./pages/dashboard/CreateBoard.jsx";
import CreatePoll from "./pages/dashboard/CreatePoll.jsx";
import CompareOptions from "./pages/dashboard/CompareOptions.jsx";
import OpenDiscussion from "./pages/dashboard/OpenDiscussion.jsx";
import MyVotes from "./pages/dashboard/MyVotes.jsx";
import Compare from "./pages/dashboard/Compare.jsx";
import Discuss from "./pages/dashboard/Discuss.jsx";
import AllBoards from "./pages/dashboard/AllBoards.jsx";
import Communities from "./pages/dashboard/communities/Communities.jsx";
import CreateCommunity from "./pages/dashboard/communities/CreateCommunity.jsx";
import CommunityDetails from "./pages/dashboard/communities/CommunityDetails.jsx";
import EditBoard from "./pages/dashboard/EditBoard.jsx";

function RequireAuth({ children }) {
    const { user, loading } = useAuth();

    if (loading) {
        return (
            <div className="flex min-h-screen items-center justify-center">
                <p className="text-plum font-medium">
                    Checking authentication...
                </p>
            </div>
        );
    }

    return user ? children : <Navigate to="/login" replace />;
}

function RequireRole({ allowed, children }) {
    const { user, loading } = useAuth();
    if (loading) return null;
    if (!user) return <Navigate to="/login" replace />;
    const role = String(user.role || "").toLowerCase();
    return allowed.includes(role) ? children : <Navigate to="/dashboard" replace />;
}

function DashboardIndex() {
    const { user, loading } = useAuth();

    if (loading) return null;

    if (!user) return <Navigate to="/login" replace />;

    if (user.role === "admin") {
        return <Navigate to="/dashboard/admin" replace />;
    }

    if (user.role === "moderator") {
        return <Navigate to="/dashboard/moderator" replace />;
    }

    return <UserDashboard />;
}

export default function App() {
    return (
        <AuthProvider>
            <BrowserRouter>
                <Routes>
                    <Route path="/" element={<Navigate to="/login" replace />} />
                    <Route path="/login" element={<Login />} />
                    <Route path="/register" element={<Register />} />

                    <Route path="/dashboard" element={<RequireAuth><DashboardLayout /></RequireAuth>}>
                        <Route index element={<DashboardIndex />} />

                        {/* User routes */}
                        <Route path="boards" element={<RequireRole allowed={["user"]}><AllBoards /></RequireRole>} />
                        <Route path="boards/new" element={<RequireRole allowed={["user"]}><CreateBoard /></RequireRole>} />
                        <Route path="boards/:id/edit" element={<RequireRole allowed={["user"]}><EditBoard /></RequireRole>} />
                        <Route path="polls/new" element={<RequireRole allowed={["user"]}><CreatePoll /></RequireRole>} />
                        <Route path="compare/new" element={<RequireRole allowed={["user"]}><CompareOptions /></RequireRole>} />
                        <Route path="discuss/new" element={<RequireRole allowed={["user"]}><OpenDiscussion /></RequireRole>} />
                        <Route path="votes" element={<RequireRole allowed={["user"]}><MyVotes /></RequireRole>} />
                        <Route path="compare" element={<RequireRole allowed={["user"]}><Compare /></RequireRole>} />
                        <Route path="discuss" element={<RequireRole allowed={["user"]}><Discuss /></RequireRole>} />
                        <Route path="communities" element={<RequireRole allowed={["user"]}><Communities /></RequireRole>} />
                        <Route path="communities/new" element={<RequireRole allowed={["user"]}><CreateCommunity /></RequireRole>} />
                        <Route path="communities/:id" element={<RequireRole allowed={["user"]}><CommunityDetails /></RequireRole>} />

                        {/* Admin routes — protected by role */}
                        <Route path="admin" element={<RequireRole allowed={["admin"]}><AdminDashboard /></RequireRole>} />
                        <Route path="admin/users" element={<RequireRole allowed={["admin"]}><AdminUsers /></RequireRole>} />
                        <Route path="admin/analytics" element={<RequireRole allowed={["admin"]}><AdminAnalytics /></RequireRole>} />
                        <Route path="admin/reports" element={<RequireRole allowed={["admin"]}><AdminReports /></RequireRole>} />

                        {/* Moderator routes — protected by role */}
                        <Route path="moderator" element={<RequireRole allowed={["moderator"]}><ModeratorDashboard /></RequireRole>} />
                        <Route path="moderator/flagged" element={<RequireRole allowed={["moderator"]}><ModeratorFlagged /></RequireRole>} />
                        <Route path="moderator/discussions" element={<RequireRole allowed={["moderator"]}><ModeratorDiscussions /></RequireRole>} />
                        <Route path="moderator/analytics" element={<RequireRole allowed={["moderator"]}><ModeratorAnalytics /></RequireRole>} />
                        <Route path="moderator/decisions" element={<RequireRole allowed={["moderator"]}><ModeratorDecisions /></RequireRole>} />
                    </Route>

                    <Route path="*" element={<Navigate to="/login" replace />} />
                </Routes>
            </BrowserRouter>
        </AuthProvider>
    );
}
