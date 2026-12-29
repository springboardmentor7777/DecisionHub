import { useState, useEffect, useCallback } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import Brand from '../components/Brand'
import NotificationDrawer from '../components/NotificationDrawer'
import {
  getDashboardData,
  getTotalUsers,
  getCurrentUserProfile
} from '../services/dashboardService'
import { useDecisionContext } from '../context/DecisionContext'
import { useAuth } from '../context/AuthContext'

const dashboardConfig = {
  USER: {
    title: 'My Dashboard',
    subtitle: 'Welcome back! Here is your activity overview.',
    navigation: [
      { label: 'Overview', path: 'overview' },
      { label: 'My Decisions', path: 'decisions' },
      { label: 'Option Comparison', path: 'compare' },
      { label: 'My Votes', path: 'votes' },
      { label: 'Communities', path: 'communities' },
      { label: 'Notifications', path: 'notifications' },
    ],
  },

  ADMINISTRATOR: {
    title: 'Admin Dashboard',
    subtitle: 'Monitor and manage the DecisionHub platform.',
    navigation: [
      { label: 'Overview', path: 'overview' },
      { label: 'User Management', path: 'users' },
      { label: 'Communities', path: 'communities' },
      { label: 'Reports', path: 'reports' },
      { label: 'System Logs', path: 'logs' },
      { label: 'Settings', path: 'settings' },
      { label: 'Notifications', path: 'notifications' },
    ],
  },

  COMMUNITY_MODERATOR: {
    title: 'Moderator Dashboard',
    subtitle: 'Manage your communities and discussions.',
    navigation: [
      { label: 'Overview', path: 'overview' },
      { label: 'My Communities', path: 'communities' },
      { label: 'Decisions', path: 'decisions' },
      { label: 'Discussions', path: 'discussions' },
      { label: 'Moderation', path: 'moderation' },
      { label: 'Notifications', path: 'notifications' },
    ],
  },
}

const roleLabels = {
  USER: 'User',
  ADMINISTRATOR: 'Administrator',
  COMMUNITY_MODERATOR: 'Community Moderator',
}

const moduleRoutes = {
  decisions: '/decisions',
  compare: '/compare',
  votes: '/voting',
  communities: '/communities',
  notifications: '/notifications',
  reports: '/moderation',
  logs: '/admin/logs',
  moderation: '/moderation',
}

const sectionContent = {
  users: {
    title: 'User Management',
    description: 'Manage users across the DecisionHub platform.',
  },
  reports: {
    title: 'Reports',
    description: 'Review platform reports and activities.',
  },
  settings: {
    title: 'Settings',
    description: 'Manage your platform settings.',
  },
  discussions: {
    title: 'Discussions',
    description: 'View and manage community discussions.',
  },
  moderation: {
    title: 'Moderation',
    description: 'Review community content and moderation activities.',
  },
}

const quickActions = [
  {
    title: 'Decision Board',
    description: 'Create and manage decisions with multiple options.',
    icon: '▤',
    path: '/decisions',
    color: 'bg-indigo-100 text-indigo-700',
  },
  {
    title: 'Option Comparison',
    description: 'Compare options using criteria, scores and rankings.',
    icon: '⇄',
    path: '/compare',
    color: 'bg-purple-100 text-purple-700',
  },
  {
    title: 'Voting & Polling',
    description: 'Create polls, submit votes and view results.',
    icon: '✓',
    path: '/voting',
    color: 'bg-blue-100 text-blue-700',
  },
  {
    title: 'Communities',
    description: 'Create, discover and join communities.',
    icon: '◎',
    path: '/communities',
    color: 'bg-emerald-100 text-emerald-700',
  },
  {
    title: 'Notifications',
    description: 'View your decision, voting and community updates.',
    icon: '🔔',
    path: '/notifications',
    color: 'bg-amber-100 text-amber-700',
  },
]

const adminQuickActions = [
  {
    title: 'User Management',
    description: 'Manage platform users and account roles.',
    icon: '◎',
    path: '/dashboard/users',
    color: 'bg-indigo-100 text-indigo-700',
  },
  {
    title: 'Communities',
    description: 'View available platform communities.',
    icon: '◎',
    path: '/communities',
    color: 'bg-emerald-100 text-emerald-700',
  },
  {
    title: 'Reports',
    description: 'Review platform reports and activities.',
    icon: '▤',
    path: '/moderation',
    color: 'bg-purple-100 text-purple-700',
  },
  {
    title: 'System Logs',
    description: 'See activity, refused requests and errors.',
    icon: '≡',
    path: '/admin/logs',
    color: 'bg-slate-200 text-slate-700',
  },
  {
    title: 'Settings',
    description: 'Access platform configuration.',
    icon: '⚙',
    path: '/dashboard/settings',
    color: 'bg-blue-100 text-blue-700',
  },
  {
    title: 'Notifications',
    description: 'View workspace updates.',
    icon: '🔔',
    path: '/notifications',
    color: 'bg-amber-100 text-amber-700',
  },
]

const moderatorQuickActions = [
  {
    title: 'My Communities',
    description: 'View and participate in communities.',
    icon: '◎',
    path: '/communities',
    color: 'bg-emerald-100 text-emerald-700',
  },
  {
    title: 'Decision Board',
    description: 'View and manage available decisions.',
    icon: '▤',
    path: '/decisions',
    color: 'bg-indigo-100 text-indigo-700',
  },
  {
    title: 'Discussions',
    description: 'Access community discussions.',
    icon: '…',
    path: '/dashboard/discussions',
    color: 'bg-purple-100 text-purple-700',
  },
  {
    title: 'Moderation',
    description: 'Review community moderation activities.',
    icon: '✓',
    path: '/moderation',
    color: 'bg-blue-100 text-blue-700',
  },
  {
    title: 'Notifications',
    description: 'View community and workspace updates.',
    icon: '🔔',
    path: '/notifications',
    color: 'bg-amber-100 text-amber-700',
  },
]

function Dashboard() {
  const { user, logout, isAuthenticated } = useAuth()

  // Identify the actual logged-in user's role
  const actualRole = user?.role

  const validRole = Object.prototype.hasOwnProperty.call(
      dashboardConfig,
      actualRole
  )

  const currentConfig = validRole
      ? dashboardConfig[actualRole]
      : dashboardConfig.USER

  const navigate = useNavigate()
  const { section } = useParams()

  const {
    decisions,
    setDecisions,
    communities,
    setCommunities,
    polls,
    setPolls,
    ballots,
    setBallots,
  } = useDecisionContext()

  const [dashboardLoading, setDashboardLoading] = useState(true)
  const [dashboardError, setDashboardError] = useState('')
  const [notificationCount, setNotificationCount] = useState(0)
  const [notificationsOpen, setNotificationsOpen] = useState(false)
  const closeNotifications = useCallback(() => setNotificationsOpen(false), [])
  // Open the panel on this page; Ctrl/Cmd/Shift+click still opens the full page in a new tab.
  const openNotifications = (event) => {
    if (event.ctrlKey || event.metaKey || event.shiftKey) return
    event.preventDefault()
    setNotificationsOpen(true)
  }
  const [totalUsers, setTotalUsers] = useState(null)
  const [usersLoading, setUsersLoading] = useState(true)
  const [profileOpen, setProfileOpen] = useState(false)
  const [profile, setProfile] = useState(null)
  // Load dashboard information from backend
  useEffect(() => {
    let active = true

    async function loadDashboard() {
      setDashboardLoading(true)
      setDashboardError('')

      try {
        const data = await getDashboardData()

        if (!active) return

        setNotificationCount(data.unread || 0)
        setDecisions(data.decisions)
        setCommunities(data.communities)
        setPolls(data.polls)
        setBallots(data.ballots)
      } catch (err) {
        if (active) {
          setDashboardError(
              err.response?.data?.message ||
              'Unable to load dashboard data.'
          )
        }
      } finally {
        if (active) {
          setDashboardLoading(false)
        }
      }
    }

    if (isAuthenticated && validRole) {
      loadDashboard()
    } else {
      setDashboardLoading(false)
    }

    return () => {
      active = false
    }
  }, [
    isAuthenticated,
    validRole,
    user?.email,
    actualRole,
    setDecisions,
    setCommunities,
    setPolls,
    setBallots,
  ])
  useEffect(() => {
    let active = true

    setTotalUsers(null)
    setProfile(null)
    setProfileOpen(false)
    setUsersLoading(true)

    if (isAuthenticated && validRole) {
      getCurrentUserProfile()
          .then((data) => {
            if (active) setProfile(data)
          })
          .catch(() => {
            if (active) setProfile(null)
          })

      if (actualRole === 'ADMINISTRATOR') {
        getTotalUsers()
            .then((count) => {
              if (active) setTotalUsers(count)
            })
            .catch(() => {
              if (active) setTotalUsers(null)
            })
            .finally(() => {
              if (active) setUsersLoading(false)
            })
      } else {
        setUsersLoading(false)
      }
    } else {
      setUsersLoading(false)
    }

    return () => {
      active = false
    }
  }, [isAuthenticated, validRole, actualRole, user?.email])
  // Logout functionality
  const handleLogout = () => {
    logout()
    navigate('/login', { replace: true })
  }

  const activeSection = section || 'overview'

  const selectedNavigation = currentConfig.navigation.find(
      (item) => item.path === activeSection
  )

  const isSectionAllowed = currentConfig.navigation.some(
      (item) => item.path === activeSection
  )

  const currentSection = isSectionAllowed
      ? sectionContent[activeSection]
      : undefined

  const currentModule = isSectionAllowed
      ? moduleRoutes[activeSection]
      : undefined

  const joinedCommunities = communities.filter(
      (community) => community.joined
  )

  const votedPolls = polls.filter((poll) =>
      Object.prototype.hasOwnProperty.call(ballots, poll.id)
  )

  // User dashboard statistics
  const userStats = [
    {
      label: 'Available Decisions',
      value: dashboardLoading
          ? '...'
          : dashboardError
              ? '-'
              : decisions.length,
      icon: '▤',
      color: 'bg-indigo-50 text-indigo-700',
    },
    {
      label: 'My Votes',
      value: dashboardLoading
          ? '...'
          : dashboardError
              ? '-'
              : votedPolls.length,
      icon: '✓',
      color: 'bg-purple-50 text-purple-700',
    },
    {
      label: 'Communities Joined',
      value: dashboardLoading
          ? '...'
          : dashboardError
              ? '-'
              : joinedCommunities.length,
      icon: '◎',
      color: 'bg-blue-50 text-blue-700',
    },
  ]

  // Admin dashboard statistics
  const adminStats = [
    {
      label: 'Total Users',
      value: usersLoading ? '...' : (totalUsers ?? '—'),
      icon: '◎',
      color: 'bg-indigo-50 text-indigo-700',
    },
    {
      label: 'Workspace Communities',
      value: dashboardLoading
          ? '...'
          : dashboardError
              ? '-'
              : communities.length,
      icon: '◎',
      color: 'bg-purple-50 text-purple-700',
    },
    {
      label: 'Workspace Decisions',
      value: dashboardLoading
          ? '...'
          : dashboardError
              ? '-'
              : decisions.length,
      icon: '▤',
      color: 'bg-blue-50 text-blue-700',
    },
  ]

  // Moderator dashboard statistics
  const moderatorStats = [
    {
      label: 'Communities Joined',
      value: dashboardLoading
          ? '...'
          : dashboardError
              ? '-'
              : joinedCommunities.length,
      icon: '◎',
      color: 'bg-indigo-50 text-indigo-700',
    },
    {
      label: 'Workspace Decisions',
      value: dashboardLoading
          ? '...'
          : dashboardError
              ? '-'
              : decisions.length,
      icon: '▤',
      color: 'bg-purple-50 text-purple-700',
    },
    {
      label: 'Pending Discussions',
      value: '—',
      icon: '…',
      color: 'bg-blue-50 text-blue-700',
    },
  ]

  // Automatically select statistics using actual role
  const stats =
      actualRole === 'ADMINISTRATOR'
          ? adminStats
          : actualRole === 'COMMUNITY_MODERATOR'
              ? moderatorStats
              : userStats

  // Automatically select role-based quick actions
  const currentQuickActions =
      actualRole === 'ADMINISTRATOR'
          ? adminQuickActions
          : actualRole === 'COMMUNITY_MODERATOR'
              ? moderatorQuickActions
              : quickActions

  // Generate workspace activities
  const activities = [
    ...decisions.map((decision) => ({
      id: `decision-${decision.id}`,
      message: `Available decision: ${decision.title}`,
      category: 'Decision',
      path: '/decisions',
    })),

    ...polls.map((poll) => ({
      id: `poll-${poll.id}`,
      message: `Available poll: ${poll.title}`,
      category: 'Polling',
      path: '/voting',
    })),

    ...votedPolls.map((poll) => ({
      id: `vote-${poll.id}`,
      message: `Vote submitted: ${poll.title}`,
      category: 'Voting',
      path: '/voting',
    })),

    ...communities.map((community) => ({
      id: `community-${community.id}`,
      message: `Available community: ${community.name}`,
      category: 'Community',
      path: '/communities',
    })),

    ...joinedCommunities.map((community) => ({
      id: `joined-${community.id}`,
      message: `Joined community: ${community.name}`,
      category: 'Membership',
      path: '/communities',
    })),
  ]



  // Handle role-based dashboard navigation
  const handleNavigation = (path) => {
    const allowed = currentConfig.navigation.some(
        (item) => item.path === path
    )

    if (!allowed) {
      navigate('/dashboard')
      return
    }

    if (path === 'notifications') {
      setNotificationsOpen(true)
    } else if (path === 'overview') {
      navigate('/dashboard')
    } else if (moduleRoutes[path]) {
      navigate(moduleRoutes[path])
    } else {
      navigate(`/dashboard/${path}`)
    }
  }

  // Prevent dashboard access with an invalid session role
  if (!isAuthenticated || !validRole) {
    return (
        <div className="flex min-h-screen items-center justify-center bg-slate-50 p-6">
          <div className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-8 text-center shadow-sm">
            <h2 className="text-xl font-bold text-slate-900">
              Authentication Required
            </h2>

            <p className="mt-3 text-sm text-slate-500">
              Please sign in again using a valid account.
            </p>

            <button
                type="button"
                onClick={handleLogout}
                className="mt-6 rounded-lg bg-indigo-600 px-5 py-3 text-sm font-semibold text-white hover:bg-indigo-700"
            >
              Go to Login
            </button>
          </div>
        </div>
    )
  }

  return (
      <div className="flex min-h-screen bg-slate-50">

        {/* Sidebar */}
        <aside className="hidden w-64 shrink-0 flex-col border-r border-slate-200 bg-white p-6 lg:flex">

          <Link
              to="/"
              aria-label="DecisionHub home"
              className="shrink-0 transition hover:opacity-90"
          >
            <Brand />
          </Link>

          <div className="mt-10">

            <p className="mb-4 text-xs font-semibold uppercase tracking-wider text-slate-400">
              Workspace
            </p>

            <nav
                aria-label="Sidebar navigation"
                className="space-y-2"
            >
              {currentConfig.navigation.map((item) => (
                  <button
                      key={item.path}
                      type="button"
                      onClick={() => handleNavigation(item.path)}
                      aria-current={
                        activeSection === item.path
                            ? 'page'
                            : undefined
                      }
                      className={`flex w-full items-center justify-between rounded-lg px-4 py-3 text-left text-sm font-medium transition ${
                          activeSection === item.path
                              ? 'bg-indigo-50 text-indigo-700'
                              : 'text-slate-600 hover:bg-slate-50'
                      }`}
                  >
                    <span>{item.label}</span>

                    {item.path === 'notifications' &&
                        notificationCount > 0 && (
                            <span className="rounded-full bg-indigo-600 px-2 py-0.5 text-xs text-white">
                      {notificationCount}
                    </span>
                        )}
                  </button>
              ))}
            </nav>
          </div>

          </aside>

        {notificationsOpen && <NotificationDrawer
            onClose={closeNotifications} onUnread={setNotificationCount} />}

        {/* Main Content */}
        <main className="min-w-0 flex-1">

          {/* Header */}
          <header className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 bg-white px-5 py-5 sm:px-8">

            <div>

              <p className="text-sm text-slate-500">
                DecisionHub / {selectedNavigation?.label || 'Overview'}
              </p>

              <h1 className="mt-1 text-xl font-bold text-slate-900">
                {currentConfig.title}
              </h1>

            </div>

            <div className="flex flex-wrap items-center gap-3">

              {['COMMUNITY_MODERATOR','ADMINISTRATOR'].includes(actualRole) &&
                <Link to="/moderation" className="text-sm font-semibold text-indigo-700">Review reports</Link>}
              {/* Notifications */}
              <Link
                  to="/notifications"
                  onClick={openNotifications}
                  aria-haspopup="dialog"
                  className="relative rounded-lg border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
              >
                🔔 Notifications

                {notificationCount > 0 && (
                    <span className="ml-2 rounded-full bg-indigo-600 px-2 py-0.5 text-xs text-white">
                  {notificationCount}
                </span>
                )}
              </Link>

              {/* Actual Authenticated User Role */}
              <span
                  className={`rounded-lg border px-4 py-2 text-sm font-semibold ${
                      actualRole === 'ADMINISTRATOR'
                          ? 'border-purple-200 bg-purple-50 text-purple-700'
                          : actualRole === 'COMMUNITY_MODERATOR'
                              ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                              : 'border-indigo-200 bg-indigo-50 text-indigo-700'
                  }`}
              >
              Role: {roleLabels[actualRole]}
            </span>

              {/* Profile Section */}
<div className="relative">
  <button
    type="button"
    onClick={() => setProfileOpen((previous) => !previous)}
    aria-label="My Profile"
    aria-expanded={profileOpen}
    className="flex h-11 w-11 items-center justify-center rounded-full border border-indigo-200 bg-indigo-50 text-indigo-600 transition hover:bg-indigo-100"
  >
    <svg
      xmlns="http://www.w3.org/2000/svg"
      className="h-6 w-6"
      fill="none"
      viewBox="0 0 24 24"
      stroke="currentColor"
      strokeWidth="1.8"
      aria-hidden="true"
    >
      <circle cx="12" cy="8" r="4" />
      <path d="M4 21v-2a8 8 0 0 1 16 0v2" />
    </svg>
  </button>

  {profileOpen && (
    <div className="fixed inset-0 z-50">

      <button
        type="button"
        aria-label="Close profile overlay"
        onClick={() => setProfileOpen(false)}
        className="absolute inset-0 bg-slate-900/30"
      />

      <section
        aria-label="Account profile"
        className="absolute right-0 top-0 flex h-full w-full max-w-sm flex-col overflow-y-auto bg-white p-6 shadow-2xl"
      >
        <div className="flex items-center justify-between border-b border-slate-200 pb-5">
          <h2 className="text-xl font-bold text-slate-900">
            My Profile
          </h2>

          <button
            type="button"
            aria-label="Close profile"
            onClick={() => setProfileOpen(false)}
            className="flex h-9 w-9 items-center justify-center rounded-full bg-slate-100 text-xl text-slate-600 hover:bg-slate-200"
          >
            &times;
          </button>
        </div>

        <div className="flex flex-col items-center py-8 text-center">
          <div className="flex h-24 w-24 items-center justify-center rounded-full bg-indigo-100 text-4xl font-bold text-indigo-600">
            {(profile?.fullName || user?.email || 'U')
              .charAt(0)
              .toUpperCase()}
          </div>

          <h3 className="mt-4 text-xl font-bold text-slate-900">
            {profile?.fullName || 'My Account'}
          </h3>

          <p className="mt-2 break-all text-sm text-slate-500">
            {profile?.email || user?.email}
          </p>

          <span className="mt-3 rounded-full bg-indigo-50 px-4 py-2 text-xs font-semibold text-indigo-700">
            {roleLabels[actualRole]}
          </span>
        </div>

        <div className="space-y-5 rounded-xl border border-slate-200 bg-slate-50 p-5">

          <div>
            <p className="text-xs font-semibold uppercase text-slate-400">
              Full Name
            </p>
            <p className="mt-1 text-sm font-medium text-slate-800">
              {profile?.fullName || 'Unavailable'}
            </p>
          </div>

          <div>
            <p className="text-xs font-semibold uppercase text-slate-400">
              Email Address
            </p>
            <p className="mt-1 break-all text-sm font-medium text-slate-800">
              {profile?.email || user?.email}
            </p>
          </div>

          <div>
            <p className="text-xs font-semibold uppercase text-slate-400">
              Account Role
            </p>
            <p className="mt-1 text-sm font-medium text-slate-800">
              {roleLabels[actualRole]}
            </p>
          </div>

          <div>
            <p className="text-xs font-semibold uppercase text-slate-400">
              Account Status
            </p>
            <p className="mt-1 text-sm font-medium text-emerald-600">
              Signed in
            </p>
          </div>

        </div>

        <Link
          to="/"
          className="mt-6 rounded-lg border border-indigo-200 px-4 py-3 text-center text-sm font-semibold text-indigo-600 hover:bg-indigo-50"
        >
          Back to home
        </Link>

        <button
          type="button"
          onClick={handleLogout}
          className="mt-3 rounded-lg bg-red-600 px-4 py-3 text-sm font-semibold text-white hover:bg-red-700"
        >
          Logout
        </button>

      </section>
    </div>
  )}
</div>

{/* Logout Button */}
              <button
                  type="button"
                  onClick={handleLogout}
                  className="rounded-lg bg-red-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-red-700"
              >
                Logout
              </button>

            </div>
          </header>

          {/* Mobile Navigation */}
          <nav
              aria-label="Dashboard navigation"
              className="flex gap-2 overflow-x-auto border-b border-slate-200 bg-white px-4 py-3 lg:hidden"
          >
            {currentConfig.navigation.map((item) => (
                <button
                    key={item.path}
                    type="button"
                    onClick={() => handleNavigation(item.path)}
                    aria-current={
                      activeSection === item.path
                          ? 'page'
                          : undefined
                    }
                    className={`shrink-0 rounded-lg px-4 py-2 text-sm font-medium transition ${
                        activeSection === item.path
                            ? 'bg-indigo-50 text-indigo-700'
                            : 'text-slate-600 hover:bg-slate-50'
                    }`}
                >
                  {item.label}

                  {item.path === 'notifications' &&
                      notificationCount > 0 &&
                      ` (${notificationCount})`}
                </button>
            ))}
          </nav>

          {/* Dashboard Body */}
          <div className="mx-auto max-w-7xl p-5 sm:p-8">

            {!isSectionAllowed ? (

                /* Unauthorized Dashboard Section */
                <section className="rounded-xl border border-red-200 bg-white p-8 shadow-sm">

                  <h2 className="text-2xl font-bold text-red-700">
                    Access Denied
                  </h2>

                  <p className="mt-2 text-sm text-slate-500">
                    Your account role does not have permission to access this dashboard section.
                  </p>

                  <button
                      type="button"
                      onClick={() => navigate('/dashboard')}
                      className="mt-6 rounded-lg bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700"
                  >
                    Back to Overview
                  </button>

                </section>

            ) : activeSection === 'overview' ? (

                <>

                  <div className="mb-8">

                    <h2 className="text-2xl font-bold text-slate-900">
                      Overview
                    </h2>

                    <p className="mt-2 text-sm text-slate-500">
                      {currentConfig.subtitle}
                    </p>

                  </div>

                  {dashboardLoading && (
                      <p
                          role="status"
                          className="mb-5 rounded-lg bg-blue-50 p-4 text-blue-700"
                      >
                        Loading dashboard data...
                      </p>
                  )}

                  {dashboardError && (
                      <p
                          role="alert"
                          className="mb-5 rounded-lg bg-red-50 p-4 text-red-700"
                      >
                        {dashboardError}
                      </p>
                  )}

                  {/* Dynamic Statistics */}
                  <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">

                    {stats.map((stat) => (
                        <div
                            key={stat.label}
                            className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm"
                        >

                          <p className="text-sm font-medium text-slate-500">
                            {stat.label}
                          </p>

                          <div className="mt-4 flex items-center justify-between">

                            <p className="text-3xl font-bold text-slate-900">
                              {stat.value}
                            </p>

                            <div
                                className={`flex h-11 w-11 items-center justify-center rounded-xl text-lg font-bold ${stat.color}`}
                            >
                              {stat.icon}
                            </div>

                          </div>
                        </div>
                    ))}

                  </div>

                  {/* Role-Based Quick Actions */}
                  <section className="mt-8">

                    <h3 className="text-lg font-bold text-slate-900">
                      Quick Actions
                    </h3>

                    <p className="mt-1 text-sm text-slate-500">
                      Access the modules available for your account role.
                    </p>

                    <div className="mt-5 grid gap-5 sm:grid-cols-2 xl:grid-cols-3">

                      {currentQuickActions.map((action) => (
                          <Link
                              key={action.path}
                              to={action.path}
                              onClick={action.path === '/notifications' ? openNotifications : undefined}
                              className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm transition hover:border-indigo-300 hover:shadow-md"
                          >

                            <div
                                className={`flex h-12 w-12 items-center justify-center rounded-xl text-xl font-bold ${action.color}`}
                            >
                              {action.icon}
                            </div>

                            <h4 className="mt-4 font-bold text-slate-900">
                              {action.title}
                            </h4>

                            <p className="mt-2 text-sm leading-6 text-slate-500">
                              {action.description}
                            </p>

                            <p className="mt-4 text-sm font-semibold text-indigo-600">
                              Open Module →
                            </p>

                          </Link>
                      ))}

                    </div>
                  </section>

                  {/* Activity Summary */}
                  <section className="mt-8 rounded-xl border border-slate-200 bg-white p-6 shadow-sm">

                    <div className="flex flex-wrap items-center justify-between gap-3">

                      <div>

                        <h3 className="text-lg font-bold text-slate-900">
                          Activity Summary
                        </h3>

                        <p className="mt-1 text-sm text-slate-500">
                          Updates from your current workspace.
                        </p>

                      </div>

                      <Link
                          to="/notifications"
                          onClick={openNotifications}
                          className="text-sm font-semibold text-indigo-600 hover:text-indigo-700"
                      >
                        View All Updates →
                      </Link>

                    </div>

                    {dashboardLoading ? (

                        <p className="mt-6 text-sm text-slate-500">
                          Loading activities...
                        </p>

                    ) : dashboardError ? (

                        <p className="mt-6 text-sm text-red-600">
                          Unable to load activities.
                        </p>

                    ) : activities.length === 0 ? (

                        <div className="mt-6 rounded-lg border border-dashed border-slate-300 bg-slate-50 p-8 text-center">

                          <p className="font-semibold text-slate-700">
                            No activity yet
                          </p>

                          <p className="mt-2 text-sm text-slate-500">
                            Workspace activities will appear here.
                          </p>

                        </div>

                    ) : (

                        <div className="mt-6 divide-y divide-slate-100">

                          {activities.slice(0, 6).map((activity) => (
                              <Link
                                  key={activity.id}
                                  to={activity.path}
                                  className="flex items-start gap-4 rounded-lg px-2 py-4 transition hover:bg-slate-50"
                              >

                                <div className="mt-2 h-2.5 w-2.5 shrink-0 rounded-full bg-indigo-500" />

                                <div>

                                  <p className="text-sm font-medium text-slate-700">
                                    {activity.message}
                                  </p>

                                  <p className="mt-1 text-xs text-slate-500">
                                    {activity.category}
                                  </p>

                                </div>

                              </Link>
                          ))}

                        </div>
                    )}

                  </section>

                  <p className="mt-6 text-xs leading-6 text-slate-500">
                    Workspace statistics are loaded from the backend database.
                    Dashboard navigation is based on your authenticated account role.
                    Admin management and permanent notifications require further integration.
                  </p>

                </>

            ) : currentModule ? (

                /* Existing Dashboard Module */
                <section className="rounded-xl border border-slate-200 bg-white p-8 shadow-sm">

                  <h2 className="text-2xl font-bold text-slate-900">
                    {selectedNavigation?.label || 'Workspace Module'}
                  </h2>

                  <p className="mt-2 text-sm text-slate-500">
                    This module is available in the DecisionHub workspace.
                  </p>

                  <div className="mt-6 flex flex-wrap gap-3">

                    <Link
                        to={currentModule}
                        className="rounded-lg bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700"
                    >
                      Open Module
                    </Link>

                    <Link
                        to="/dashboard"
                        className="rounded-lg border border-slate-300 px-5 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50"
                    >
                      Back to Overview
                    </Link>

                  </div>

                </section>

            ) : currentSection ? (

                /* Role-Specific Upcoming Sections */
                <section className="rounded-xl border border-slate-200 bg-white p-8 shadow-sm">

                  <p className="text-sm font-medium text-indigo-600">
                    DecisionHub Workspace
                  </p>

                  <h2 className="mt-3 text-2xl font-bold text-slate-900">
                    {currentSection.title}
                  </h2>

                  <p className="mt-2 text-sm leading-6 text-slate-500">
                    {currentSection.description}
                  </p>

                  <div className="mt-8 rounded-lg border border-dashed border-slate-300 bg-slate-50 p-6 text-center">

                    <p className="font-medium text-slate-700">
                      This section is under development.
                    </p>

                    <p className="mt-2 text-sm text-slate-500">
                      Backend integration for this feature is pending.
                    </p>

                  </div>

                  <button
                      type="button"
                      onClick={() => navigate('/dashboard')}
                      className="mt-6 rounded-lg bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-indigo-700"
                  >
                    Back to Overview
                  </button>

                </section>

            ) : (

                /* Invalid Dashboard Section */
                <section className="rounded-xl border border-slate-200 bg-white p-8 shadow-sm">

                  <h2 className="text-2xl font-bold text-slate-900">
                    Page not found
                  </h2>

                  <p className="mt-2 text-sm text-slate-500">
                    This Dashboard section does not exist.
                  </p>

                  <button
                      type="button"
                      onClick={() => navigate('/dashboard')}
                      className="mt-6 rounded-lg bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-indigo-700"
                  >
                    Back to Overview
                  </button>

                </section>

            )}

            {/* Footer */}
            <footer className="mt-10 border-t border-slate-200 py-5 text-center text-xs text-slate-400">
              DecisionHub — Collaborative Decision-Making Platform
            </footer>

          </div>
        </main>
      </div>
  )
}

export default Dashboard