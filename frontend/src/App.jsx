import { lazy, Suspense } from "react";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { AuthProvider, useAuth } from "./context/AuthContext";
import DashboardLayout from "./components/dashboard/DashboardLayout.jsx";

const Login = lazy(() => import("./pages/Login.jsx"));
const Register = lazy(() => import("./pages/Register.jsx"));
const UserDashboard = lazy(() => import("./pages/dashboard/UserDashboard.jsx"));
const AdminDashboard = lazy(() => import("./pages/dashboard/AdminDashboard.jsx"));
const AdminUsers = lazy(() => import("./pages/dashboard/AdminDashboard.jsx").then((module) => ({ default: module.AdminUsers })));
const AdminAnalytics = lazy(() => import("./pages/dashboard/AdminDashboard.jsx").then((module) => ({ default: module.AdminAnalytics })));
const AdminReports = lazy(() => import("./pages/dashboard/AdminDashboard.jsx").then((module) => ({ default: module.AdminReports })));
const AdminAuditLogs = lazy(() => import("./pages/dashboard/AdminAuditLogs.jsx"));
const ModeratorDashboard = lazy(() => import("./pages/dashboard/ModeratorDashboard.jsx"));
const ModeratorFlagged = lazy(() => import("./pages/dashboard/ModeratorDashboard.jsx").then((module) => ({ default: module.ModeratorFlagged })));
const ModeratorDiscussions = lazy(() => import("./pages/dashboard/ModeratorDashboard.jsx").then((module) => ({ default: module.ModeratorDiscussions })));
const ModeratorDecisions = lazy(() => import("./pages/dashboard/ModeratorDashboard.jsx").then((module) => ({ default: module.ModeratorDecisions })));
const ModeratorAnalytics = lazy(() => import("./pages/dashboard/ModeratorDashboard.jsx").then((module) => ({ default: module.ModeratorAnalytics })));
const CreateBoard = lazy(() => import("./pages/dashboard/CreateBoard.jsx"));
const CreatePoll = lazy(() => import("./pages/dashboard/CreatePoll.jsx"));
const CompareOptions = lazy(() => import("./pages/dashboard/CompareOptions.jsx"));
const OpenDiscussion = lazy(() => import("./pages/dashboard/OpenDiscussion.jsx"));
const MyVotes = lazy(() => import("./pages/dashboard/MyVotes.jsx"));
const Compare = lazy(() => import("./pages/dashboard/Compare.jsx"));
const Discuss = lazy(() => import("./pages/dashboard/Discuss.jsx"));
const AllBoards = lazy(() => import("./pages/dashboard/AllBoards.jsx"));
const Communities = lazy(() => import("./pages/dashboard/communities/Communities.jsx"));
const CreateCommunity = lazy(() => import("./pages/dashboard/communities/CreateCommunity.jsx"));
const CommunityDetails = lazy(() => import("./pages/dashboard/communities/CommunityDetails.jsx"));
const EditBoard = lazy(() => import("./pages/dashboard/EditBoard.jsx"));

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
                <Suspense fallback={(
                    <div className="flex min-h-screen items-center justify-center">
                        <p className="font-medium text-plum">Loading page...</p>
                    </div>
                )}>
                <Routes>
                    <Route path="/" element={<Navigate to="/login" replace />} />
                    <Route path="/login" element={<Login />} />
                    <Route path="/register" element={<Register />} />

                    <Route path="/dashboard" element={<RequireAuth><DashboardLayout /></RequireAuth>}>
                        <Route index element={<DashboardIndex />} />

                        {/* User / Shared participation routes */}
                        <Route path="boards" element={<RequireRole allowed={["user"]}><AllBoards /></RequireRole>} />
                        <Route path="boards/new" element={<RequireRole allowed={["user"]}><CreateBoard /></RequireRole>} />
                        <Route path="boards/:id/edit" element={<RequireRole allowed={["user"]}><EditBoard /></RequireRole>} />
                        <Route path="polls/new" element={<RequireRole allowed={["user"]}><CreatePoll /></RequireRole>} />
                        <Route path="compare/new" element={<RequireRole allowed={["user"]}><CompareOptions /></RequireRole>} />
                        <Route path="votes" element={<RequireRole allowed={["user"]}><MyVotes /></RequireRole>} />
                        <Route path="compare" element={<RequireRole allowed={["user"]}><Compare /></RequireRole>} />

                        {/* Discussions & Communities — backend enforces community membership & moderation scope */}
                        <Route path="discuss" element={<RequireRole allowed={["user", "moderator", "admin"]}><Discuss /></RequireRole>} />
                        <Route path="discuss/new" element={<RequireRole allowed={["user", "moderator", "admin"]}><OpenDiscussion /></RequireRole>} />
                        <Route path="communities" element={<RequireRole allowed={["user", "moderator", "admin"]}><Communities /></RequireRole>} />
                        <Route path="communities/new" element={<RequireRole allowed={["user", "moderator", "admin"]}><CreateCommunity /></RequireRole>} />
                        <Route path="communities/:id" element={<RequireRole allowed={["user", "moderator", "admin"]}><CommunityDetails /></RequireRole>} />

                        {/* Admin routes — protected by role */}
                        <Route path="admin" element={<RequireRole allowed={["admin"]}><AdminDashboard /></RequireRole>} />
                        <Route path="admin/users" element={<RequireRole allowed={["admin"]}><AdminUsers /></RequireRole>} />
                        <Route path="admin/analytics" element={<RequireRole allowed={["admin"]}><AdminAnalytics /></RequireRole>} />
                        <Route path="admin/reports" element={<RequireRole allowed={["admin"]}><AdminReports /></RequireRole>} />
                        <Route path="admin/logs" element={<RequireRole allowed={["admin"]}><AdminAuditLogs /></RequireRole>} />

                        {/* Moderator routes — accessible to global moderators, admins, and community creators/moderators */}
                        <Route path="moderator" element={<RequireRole allowed={["moderator", "admin"]}><ModeratorDashboard /></RequireRole>} />
                        <Route path="moderator/flagged" element={<RequireRole allowed={["user", "moderator", "admin"]}><ModeratorFlagged /></RequireRole>} />
                        <Route path="moderator/discussions" element={<RequireRole allowed={["user", "moderator", "admin"]}><ModeratorDiscussions /></RequireRole>} />
                        <Route path="moderator/analytics" element={<RequireRole allowed={["user", "moderator", "admin"]}><ModeratorAnalytics /></RequireRole>} />
                        <Route path="moderator/decisions" element={<RequireRole allowed={["moderator", "admin"]}><ModeratorDecisions /></RequireRole>} />
                    </Route>

                    <Route path="*" element={<Navigate to="/login" replace />} />
                </Routes>
                </Suspense>
            </BrowserRouter>
        </AuthProvider>
    );
}