import React, { useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import useAuth from "../hooks/useAuth";
import { boardsApi, CATEGORIES, pollLabel } from "../api/boards";
import { votesApi } from "../api/votes";
import profileApi from "../api/profile";
import Alert from "../components/common/Alert";
import Spinner from "../components/common/Spinner";
import Button from "../components/common/Button";
import Input from "../components/common/Input";
import { isPasswordAcceptable } from "../components/auth/PasswordStrengthMeter";
import NotificationCenter from "../components/notifications/NotificationCenter";
import DashboardAnalytics from "../components/analytics/DashboardAnalytics";
import {
  AdminOverview,
  AuditLogView,
  CommentsView,
  CommunitiesView,
  GuidelinesView,
  ModeratorOverview,
  PublicBoardsView,
  ReportsView,
  UsersView,
} from "../components/management/ManagementViews";

const panel = "rounded-2xl border border-slate-200 bg-white p-5 shadow-sm";
const field =
  "w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-100";
const primaryButton =
  "rounded-lg bg-brand-800 px-4 py-2 text-sm font-semibold text-white hover:bg-brand-900";
const secondaryButton =
  "rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50";

function DashboardShell({ role, children, activePage, setActivePage }) {
  const [profileOpen, setProfileOpen] = useState(false);
  const { logout, user } = useAuth();
  const navigate = useNavigate();

  const displayName = user?.displayName || "My Account";
  const initials =
    (user?.displayName || "U")
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((word) => word[0])
      .join("")
      .toUpperCase() || "U";

  const roleName =
    role === "admin"
      ? "Administrator"
      : role === "moderator"
        ? "Moderator"
        : "User";
  const links =
    role === "admin"
      ? [
          "Overview",
          "Users",
          "Roles",
          "Decisions",
          "Communities",
          "Reports",
          "Audit Log",
          "Settings",
        ]
      : role === "moderator"
        ? [
            "Overview",
            "Reported Content",
            "Discussions",
            "Comments",
            "Communities",
            "Guidelines",
            "History",
          ]
        : [
            "Overview",
            "My Decisions",
            "Create Decision",
            "Community",
            "Settings",
          ];

  async function handleLogout() {
    try {
      if (typeof logout === "function") await logout();
    } finally {
      navigate("/", { replace: true });
    }
  }

  function selectPage(item) {
    setActivePage(item);
    if (role === "user" && ["Create Decision", "My Decisions"].includes(item))
      navigate("/boards");
    if (role === "user" && item === "Community") navigate("/communities");
  }

  return (
    <div className="min-h-screen bg-paper text-slate-800">
      <div className="flex min-h-screen">
        <aside className="hidden w-64 shrink-0 flex-col bg-brand-900 text-slate-100 md:flex">
          <div className="border-b border-white/10 px-6 py-6">
            <div className="text-2xl font-extrabold tracking-tight">
              Decision<span className="text-brand-300">Hub</span>
            </div>
            <p className="mt-1 text-xs text-slate-400">{roleName} workspace</p>
          </div>
          <nav
            className="flex-1 space-y-1 px-3 py-5"
            aria-label="Dashboard navigation"
          >
            {links.map((item) => (
              <button
                key={item}
                type="button"
                onClick={() => selectPage(item)}
                className={`w-full rounded-lg px-4 py-3 text-left text-sm font-medium transition ${
                  activePage === item
                    ? "bg-brand-600 text-white"
                    : "text-slate-300 hover:bg-white/10 hover:text-white"
                }`}
              >
                <span className="mr-2">
                  {item === "Overview" ? "▦" : item === "Settings" ? "⚙" : "◈"}
                </span>
                {item}
              </button>
            ))}
          </nav>
          <div className="border-t border-white/10 p-4 text-xs text-slate-400">
            DecisionHub · Dashboard
          </div>
        </aside>

        <div className="min-w-0 flex-1">
          <header className="sticky top-0 z-20 flex items-center justify-between border-b border-slate-200 bg-white px-4 py-3 shadow-sm sm:px-6">
            <div className="flex items-center gap-3">
              <div className="text-lg font-extrabold text-brand-700 md:hidden">
                DecisionHub
              </div>
              <div className="hidden text-sm text-slate-500 md:block">
                {roleName} / {activePage}
              </div>
              <select
                className={`${field} max-w-48 md:hidden`}
                value={activePage}
                onChange={(event) => selectPage(event.target.value)}
                aria-label="Dashboard section"
              >
                {links.map((item) => (
                  <option key={item}>{item}</option>
                ))}
              </select>
            </div>

            <div className="flex items-center gap-3">
              <NotificationCenter />
              <div className="relative">
                <button
                  type="button"
                  onClick={() => setProfileOpen((value) => !value)}
                  className="flex items-center gap-2 rounded-full border border-slate-200 p-1.5 pr-3 hover:bg-slate-50"
                  aria-label="Open profile menu"
                  aria-expanded={profileOpen}
                >
                  <span className="grid h-9 w-9 place-items-center rounded-full bg-brand-100 text-sm font-bold text-brand-700">
                    {initials}
                  </span>
                  <span className="hidden text-left sm:block">
                    <span className="block max-w-[10rem] truncate text-sm font-semibold">
                      {displayName}
                    </span>
                    <span className="block text-xs text-slate-500">
                      {roleName}
                    </span>
                  </span>
                  <span className="text-slate-500">⌄</span>
                </button>
                {profileOpen && (
                  <div className="absolute right-0 mt-2 w-60 rounded-xl border border-slate-200 bg-white p-2 shadow-xl">
                    <div className="px-3 pb-2 pt-1">
                      <p className="truncate text-sm font-semibold text-slate-900">
                        {displayName}
                      </p>
                      {user?.email && (
                        <p className="truncate text-xs text-slate-500">
                          {user.email}
                        </p>
                      )}
                    </div>
                    <div className="mb-1 border-t border-slate-100" />
                    <button
                      className="w-full rounded-lg px-3 py-2 text-left text-sm hover:bg-slate-50"
                      onClick={() => {
                        setActivePage("Profile");
                        setProfileOpen(false);
                      }}
                    >
                      My Profile
                    </button>
                    <button
                      className="w-full rounded-lg px-3 py-2 text-left text-sm hover:bg-slate-50"
                      onClick={() => {
                        setActivePage("Settings");
                        setProfileOpen(false);
                      }}
                    >
                      Settings
                    </button>
                    <div className="my-1 border-t border-slate-100" />
                    <button
                      className="w-full rounded-lg px-3 py-2 text-left text-sm text-red-600 hover:bg-red-50"
                      onClick={handleLogout}
                    >
                      Sign out
                    </button>
                  </div>
                )}
              </div>
            </div>
          </header>
          <main className="mx-auto max-w-7xl space-y-6 p-4 sm:p-6 lg:p-8">
            {children}
          </main>
        </div>
      </div>
    </div>
  );
}

function Heading({ title, subtitle, action }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-4">
      <div>
        <h1 className="text-2xl font-bold text-slate-900 sm:text-3xl">
          {title}
        </h1>
        <p className="mt-1 text-sm text-slate-500">{subtitle}</p>
      </div>
      {action}
    </div>
  );
}

function StatCards({ items }) {
  return (
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
      {items.map(([label, value]) => (
        <div key={label} className={panel}>
          <p className="text-sm text-slate-500">{label}</p>
          <p className="mt-2 text-2xl font-bold text-slate-900">{value}</p>
        </div>
      ))}
    </div>
  );
}

function Empty({ children }) {
  return <p className="py-10 text-center text-sm text-slate-500">{children}</p>;
}

function useProfileData() {
  const [profile, setProfile] = useState({
    email: "",
    displayName: "",
    role: "",
    bio: "",
    interests: "",
    createdAt: null,
  });
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");

  useEffect(() => {
    let active = true;
    profileApi
      .get()
      .then((data) => {
        if (active) {
          setProfile({
            email: data.email || "",
            displayName: data.displayName || "",
            role: data.role || "",
            bio: data.bio || "",
            interests: data.interests || "",
            createdAt: data.createdAt || null,
          });
        }
      })
      .catch((error) => {
        if (active)
          setLoadError(error.message || "Unable to load your profile.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  return { profile, setProfile, loading, loadError };
}

function ProfileView() {
  const { profile, loading, loadError } = useProfileData();

  if (loading) {
    return (
      <section className={panel}>
        <div className="flex justify-center py-10">
          <Spinner size="lg" className="text-brand-600" />
        </div>
      </section>
    );
  }

  if (loadError) {
    return (
      <section className={panel}>
        <Heading title="My Profile" subtitle="Your account information." />
        <Alert type="error" className="mt-4">
          {loadError}
        </Alert>
      </section>
    );
  }

  const roles = {
    USER: "User",
    MODERATOR: "Moderator",
    ADMIN: "Administrator",
  };
  const role = roles[String(profile.role).toUpperCase()] || "User";
  const memberSince =
    profile.createdAt && !Number.isNaN(new Date(profile.createdAt).getTime())
      ? new Date(profile.createdAt).toLocaleDateString(undefined, {
          year: "numeric",
          month: "long",
          day: "numeric",
        })
      : "-";

  return (
    <section className={panel}>
      <Heading title="My Profile" subtitle="Your account information." />
      <dl className="mt-6 grid gap-5 sm:grid-cols-2">
        <div>
          <dt className="text-sm font-semibold text-slate-500">Email</dt>
          <dd className="mt-1 break-words text-sm text-slate-900">
            {profile.email || "-"}
          </dd>
        </div>
        <div>
          <dt className="text-sm font-semibold text-slate-500">Display name</dt>
          <dd className="mt-1 text-sm text-slate-900">
            {profile.displayName || "-"}
          </dd>
        </div>
        <div>
          <dt className="text-sm font-semibold text-slate-500">Role</dt>
          <dd className="mt-1 text-sm text-slate-900">{role}</dd>
        </div>
        <div>
          <dt className="text-sm font-semibold text-slate-500">Member since</dt>
          <dd className="mt-1 text-sm text-slate-900">{memberSince}</dd>
        </div>
        <div className="sm:col-span-2">
          <dt className="text-sm font-semibold text-slate-500">Bio</dt>
          <dd className="mt-1 whitespace-pre-wrap text-sm text-slate-900">
            {profile.bio || "-"}
          </dd>
        </div>
        <div className="sm:col-span-2">
          <dt className="text-sm font-semibold text-slate-500">Interests</dt>
          <dd className="mt-1 whitespace-pre-wrap text-sm text-slate-900">
            {profile.interests || "-"}
          </dd>
        </div>
      </dl>
    </section>
  );
}

function SettingsView() {
  const { profile, setProfile, loading, loadError } = useProfileData();
  const [password, setPassword] = useState({
    currentPassword: "",
    newPassword: "",
    confirmNewPassword: "",
  });
  const [savingProfile, setSavingProfile] = useState(false);
  const [changingPassword, setChangingPassword] = useState(false);
  const [profileError, setProfileError] = useState("");
  const [profileSuccess, setProfileSuccess] = useState("");
  const [passwordError, setPasswordError] = useState("");
  const [passwordSuccess, setPasswordSuccess] = useState("");
  const requestRunning = savingProfile || changingPassword;

  const saveProfile = async (event) => {
    event.preventDefault();
    setProfileError("");
    setProfileSuccess("");
    setPasswordError("");
    setPasswordSuccess("");
    setSavingProfile(true);
    try {
      const updated = await profileApi.update({
        displayName: profile.displayName.trim(),
        bio: profile.bio,
        interests: profile.interests,
      });
      setProfile((current) => ({ ...current, ...updated }));
      setProfileSuccess("Profile updated.");
    } catch (error) {
      setProfileError(error.message || "Unable to save your profile.");
    } finally {
      setSavingProfile(false);
    }
  };

  const changePassword = async (event) => {
    event.preventDefault();
    setPasswordError("");
    setPasswordSuccess("");
    setProfileError("");
    setProfileSuccess("");
    const newPassword = password.newPassword;
    const meetsPasswordRules =
      isPasswordAcceptable(newPassword) &&
      newPassword.length <= 72 &&
      /[A-Z]/.test(newPassword) &&
      /[a-z]/.test(newPassword) &&
      /[0-9]/.test(newPassword) &&
      /[^A-Za-z0-9]/.test(newPassword);

    if (!meetsPasswordRules) {
      setPasswordError(
        "Use 8-72 characters with an uppercase letter, a lowercase letter, a number, and a symbol.",
      );
      return;
    }
    if (newPassword !== password.confirmNewPassword) {
      setPasswordError("The new passwords do not match.");
      return;
    }

    setChangingPassword(true);
    try {
      await profileApi.changePassword({
        currentPassword: password.currentPassword,
        newPassword,
      });
      setPassword({
        currentPassword: "",
        newPassword: "",
        confirmNewPassword: "",
      });
      setPasswordSuccess("Password changed.");
    } catch (error) {
      setPasswordError(error.message || "Unable to change your password.");
    } finally {
      setChangingPassword(false);
    }
  };

  if (loading) {
    return (
      <section className={panel}>
        <div className="flex justify-center py-10">
          <Spinner size="lg" className="text-brand-600" />
        </div>
      </section>
    );
  }

  if (loadError) {
    return (
      <section className={panel}>
        <Heading title="Settings" subtitle="Manage your account settings." />
        <Alert type="error" className="mt-4">
          {loadError}
        </Alert>
      </section>
    );
  }

  return (
    <div className="space-y-6">
      <section className={panel}>
        <Heading title="Settings" subtitle="Manage your account settings." />
        <form className="mt-6 space-y-4" onSubmit={saveProfile}>
          {profileError && <Alert type="error">{profileError}</Alert>}
          {profileSuccess && <Alert type="success">{profileSuccess}</Alert>}
          <Input
            id="profile-display-name"
            label="Display name"
            value={profile.displayName}
            onChange={(event) =>
              setProfile({ ...profile, displayName: event.target.value })
            }
            maxLength={80}
            disabled={requestRunning}
            required
          />
          <div>
            <label
              htmlFor="profile-bio"
              className="mb-1.5 block text-sm font-semibold text-slate-700"
            >
              Bio
            </label>
            <textarea
              id="profile-bio"
              value={profile.bio}
              maxLength={1000}
              onChange={(event) =>
                setProfile({ ...profile, bio: event.target.value })
              }
              rows={4}
              className={`${field} resize-y`}
              disabled={requestRunning}
            />
          </div>
          <div>
            <label
              htmlFor="profile-interests"
              className="mb-1.5 block text-sm font-semibold text-slate-700"
            >
              Interests
            </label>
            <textarea
              id="profile-interests"
              value={profile.interests}
              maxLength={500}
              onChange={(event) =>
                setProfile({ ...profile, interests: event.target.value })
              }
              rows={3}
              className={`${field} resize-y`}
              disabled={requestRunning}
            />
          </div>
          <Button
            type="submit"
            loading={savingProfile}
            disabled={requestRunning}
          >
            Save
          </Button>
        </form>
      </section>

      <section className={panel}>
        <h2 className="text-xl font-bold text-slate-900">Change password</h2>
        <form className="mt-5 max-w-xl space-y-4" onSubmit={changePassword}>
          {passwordError && <Alert type="error">{passwordError}</Alert>}
          {passwordSuccess && <Alert type="success">{passwordSuccess}</Alert>}
          <Input
            id="current-password"
            label="Current password"
            type="password"
            autoComplete="current-password"
            value={password.currentPassword}
            onChange={(event) =>
              setPassword({ ...password, currentPassword: event.target.value })
            }
            disabled={requestRunning}
            required
          />
          <Input
            id="new-password"
            label="New password"
            type="password"
            autoComplete="new-password"
            value={password.newPassword}
            onChange={(event) =>
              setPassword({ ...password, newPassword: event.target.value })
            }
            minLength={8}
            maxLength={72}
            disabled={requestRunning}
            required
          />
          <Input
            id="confirm-new-password"
            label="Confirm new password"
            type="password"
            autoComplete="new-password"
            value={password.confirmNewPassword}
            onChange={(event) =>
              setPassword({
                ...password,
                confirmNewPassword: event.target.value,
              })
            }
            minLength={8}
            maxLength={72}
            disabled={requestRunning}
            required
          />
          <Button
            type="submit"
            loading={changingPassword}
            disabled={requestRunning}
          >
            Change password
          </Button>
        </form>
      </section>
    </div>
  );
}

export function UserDashboard() {
  const [boards, setBoards] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("All");
  const [activePage, setActivePage] = useState("Overview");
  const navigate = useNavigate();

  useEffect(() => {
    let active = true;
    const loadBoards = async () => {
      setLoading(true);
      setError("");
      try {
        const myBoards = await boardsApi.listMine();
        const results = await Promise.all(
          myBoards.map((board) => votesApi.results(board.id)),
        );
        if (active) {
          setBoards(
            myBoards.map((board, index) => ({
              ...board,
              totalVotes: results[index].totalVotes,
            })),
          );
        }
      } catch (loadError) {
        if (active) setError(loadError.message);
      } finally {
        if (active) setLoading(false);
      }
    };
    loadBoards();
    return () => {
      active = false;
    };
  }, []);

  const visibleBoards = useMemo(
    () =>
      boards.filter(
        (board) =>
          (board.title || "").toLowerCase().includes(search.toLowerCase()) &&
          (category === "All" || board.category === category),
      ),
    [boards, search, category],
  );

  const totalVotes = boards.reduce((sum, board) => sum + board.totalVotes, 0);
  const publicBoards = boards.filter(
    (board) => board.visibility === "PUBLIC",
  ).length;

  return (
    <DashboardShell
      role="user"
      activePage={activePage}
      setActivePage={setActivePage}
    >
      {activePage === "Profile" ? (
        <ProfileView />
      ) : activePage === "Settings" ? (
        <SettingsView />
      ) : (
        <>
          <Heading
            title="User Dashboard"
            subtitle="Create decisions, compare options and participate in community voting."
            action={
              <button
                onClick={() => navigate("/boards")}
                className={primaryButton}
              >
                + Create decision
              </button>
            }
          />
          <StatCards
            items={[
              ["Decision boards", boards.length],
              ["Active decisions", boards.length],
              ["Total votes", totalVotes],
              ["Public boards", publicBoards],
            ]}
          />
          {!loading && !error && <DashboardAnalytics boards={boards} />}
          <section className={panel}>
            <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-xl font-bold">Decision boards</h2>
                <p className="text-sm text-slate-500">
                  Your decisions, votes and comparisons.
                </p>
              </div>
              <input
                className={`${field} max-w-xs`}
                placeholder="Search boards..."
                value={search}
                onChange={(event) => setSearch(event.target.value)}
              />
            </div>
            <div className="mb-5 flex flex-wrap gap-3">
              <select
                className={`${field} max-w-48`}
                value={category}
                onChange={(event) => setCategory(event.target.value)}
              >
                <option value="All">All categories</option>
                {CATEGORIES.map((item) => (
                  <option key={item}>{item}</option>
                ))}
              </select>
            </div>
            {loading ? (
              <div className="flex justify-center py-10">
                <Spinner size="lg" className="text-brand-600" />
              </div>
            ) : error ? (
              <Alert type="error">{error}</Alert>
            ) : (
              <div className="space-y-4">
                {visibleBoards.map((board) => {
                  return (
                    <article
                      key={board.id}
                      className="rounded-xl border border-slate-200 p-4"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div>
                          <h3 className="font-bold">{board.title}</h3>
                          <p className="mt-1 text-sm text-slate-500">
                            {board.description || "No description provided."}
                          </p>
                          <p className="mt-2 text-xs text-brand-600">
                            {board.category} ·{" "}
                            {board.visibility === "PRIVATE"
                              ? "Private"
                              : "Public"}{" "}
                            · {pollLabel(board.pollType)} · {board.totalVotes}{" "}
                            {board.totalVotes === 1 ? "vote" : "votes"}
                          </p>
                        </div>
                        <Link
                          className={secondaryButton}
                          to={`/boards/${board.id}`}
                        >
                          Details
                        </Link>
                      </div>
                    </article>
                  );
                })}
                {!visibleBoards.length && (
                  <Empty>
                    No decision boards found. Create a board to get started.
                  </Empty>
                )}
              </div>
            )}
          </section>
        </>
      )}
    </DashboardShell>
  );
}

function ManagementDashboard({ role }) {
  const isAdmin = role === "admin";
  const [activePage, setActivePage] = useState("Overview");

  // Each page loads its own data from the backend (see components/management/ManagementViews.jsx).
  // Profile and Settings (also reachable from the profile menu) use the shared account profile form.
  let content;
  if (activePage === "Profile" || activePage === "Settings") {
    content = <ProfileView />;
  } else if (isAdmin) {
    switch (activePage) {
      case "Users":
        content = <UsersView mode="status" />;
        break;
      case "Roles":
        content = <UsersView mode="roles" />;
        break;
      case "Decisions":
        content = <PublicBoardsView />;
        break;
      case "Communities":
        content = <CommunitiesView />;
        break;
      case "Reports":
        content = <ReportsView mode="pending" />;
        break;
      case "Audit Log":
        content = <AuditLogView />;
        break;
      default:
        content = <AdminOverview />;
    }
  } else {
    switch (activePage) {
      case "Reported Content":
        content = <ReportsView mode="pending" />;
        break;
      case "Discussions":
        content = <PublicBoardsView />;
        break;
      case "Comments":
        content = <CommentsView />;
        break;
      case "Communities":
        content = <CommunitiesView />;
        break;
      case "History":
        content = <ReportsView mode="history" />;
        break;
      case "Guidelines":
        content = <GuidelinesView />;
        break;
      default:
        content = <ModeratorOverview />;
    }
  }

  return (
    <DashboardShell
      role={role}
      activePage={activePage}
      setActivePage={setActivePage}
    >
      <Heading
        title={isAdmin ? "Admin Dashboard" : "Moderator Dashboard"}
        subtitle={
          isAdmin
            ? "Platform administration and system oversight."
            : "Review reports and help maintain a respectful community."
        }
      />
      {content}
    </DashboardShell>
  );
}

export function AdminDashboard() {
  return <ManagementDashboard role="admin" />;
}

export function ModeratorDashboard() {
  return <ManagementDashboard role="moderator" />;
}

export default function DashboardPage({ role = "user" }) {
  if (role === "admin") return <AdminDashboard />;
  if (role === "moderator") return <ModeratorDashboard />;
  return <UserDashboard />;
}
