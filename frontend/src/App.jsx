import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { AuthProvider } from "./auth/AuthProvider.jsx";
import { useAuth } from "./auth/useAuth.js";
import Login from "./Login.jsx";
import { getRoleHomePath } from "./auth/roleRoutes.js";
import RoleSelection from "./RoleSelection.jsx";

function AuthRoute({ mode, expectedRole }) {
  const { status, user } = useAuth();

  if (status === "loading") {
    return (
      <main className="login-page">
        <p role="status">Restoring your session...</p>
      </main>
    );
  }

  if (status === "authenticated") {
    return <Navigate replace to={getRoleHomePath(user?.role)} />;
  }

  return <Login expectedRole={expectedRole} mode={mode} />;
}

function RoleSelectionRoute() {
  const { status, user } = useAuth();

  if (status === "loading") {
    return (
      <main className="role-selection-page">
        <p role="status">Restoring your session...</p>
      </main>
    );
  }

  if (status === "authenticated") {
    return <Navigate replace to={getRoleHomePath(user?.role)} />;
  }

  return <RoleSelection />;
}

function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route element={<RoleSelectionRoute />} path="/" />
          <Route
            element={<AuthRoute expectedRole="USER" mode="login" />}
            path="/login"
          />
          <Route
            element={<AuthRoute expectedRole="USER" mode="login" />}
            path="/user/login"
          />
          <Route
            element={<AuthRoute expectedRole="USER" mode="register" />}
            path="/register"
          />
          <Route
            element={<AuthRoute expectedRole="USER" mode="register" />}
            path="/user/register"
          />
          <Route
            element={<AuthRoute expectedRole="ADMIN" mode="login" />}
            path="/admin/login"
          />
          <Route
            element={
              <AuthRoute expectedRole="ADMIN" mode="restricted-register" />
            }
            path="/admin/register"
          />
          <Route
            element={
              <AuthRoute
                expectedRole="COMMUNITY_MODERATOR"
                mode="login"
              />
            }
            path="/moderator/login"
          />
          <Route
            element={
              <AuthRoute
                expectedRole="COMMUNITY_MODERATOR"
                mode="restricted-register"
              />
            }
            path="/moderator/register"
          />
          <Route
            element={<AuthRoute mode="forgot" />}
            path="/forgot-password"
          />
          <Route
            element={<AuthRoute mode="reset" />}
            path="/reset-password"
          />
          <Route element={<Navigate replace to="/" />} path="*" />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}

export default App;