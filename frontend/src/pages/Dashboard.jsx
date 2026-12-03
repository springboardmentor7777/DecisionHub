import { useState, useEffect } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import Brand from '../components/Brand'
import { getDashboardData } from '../services/dashboardService'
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

  ADMIN: {
    title: 'Admin Dashboard',
    subtitle: 'Monitor and manage the DecisionHub platform.',
    navigation: [
      { label: 'Overview', path: 'overview' },
      { label: 'User Management', path: 'users' },
      { label: 'Communities', path: 'communities' },
      { label: 'Reports', path: 'reports' },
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

const moduleRoutes = {
  decisions: '/decisions',
  compare: '/compare',
  votes: '/voting',
  communities: '/communities',
  notifications: '/notifications',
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

function Dashboard() {
  const { user, logout, isAuthenticated } = useAuth()

  const [previewRole, setPreviewRole] = useState(
      dashboardConfig[user?.role] ? user.role : 'USER'
  )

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

  useEffect(() => {
    let active = true

    async function loadDashboard() {
      setDashboardLoading(true)
      setDashboardError('')

      try {
        const data = await getDashboardData()

        if (!active) return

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
        if (active) setDashboardLoading(false)
      }
    }

    if (isAuthenticated) {
      loadDashboard()
    } else {
      setDashboardLoading(false)
    }

    return () => {
      active = false
    }
  }, [
    isAuthenticated,
    setDecisions,
    setCommunities,
    setPolls,
    setBallots
  ])

  // Logout functionality
  const handleLogout = () => {
    logout()
    navigate('/login', { replace: true })
  }

  const currentConfig = dashboardConfig[previewRole]
  const activeSection = section || 'overview'

  const selectedNavigation = currentConfig.navigation.find(
      (item) => item.path === activeSection
  )

  const currentSection = sectionContent[activeSection]
  const currentModule = moduleRoutes[activeSection]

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
      value: dashboardLoading ? '...' : dashboardError ? '-' : decisions.length,
      icon: '▤',
      color: 'bg-indigo-50 text-indigo-700',
    },
    {
      label: 'My Votes',
      value: dashboardLoading ? '...' : dashboardError ? '-' : votedPolls.length,
      icon: '✓',
      color: 'bg-purple-50 text-purple-700',
    },
    {
      label: 'Communities Joined',
      value: dashboardLoading ? '...' : dashboardError ? '-' : joinedCommunities.length,
      icon: '◎',
      color: 'bg-blue-50 text-blue-700',
    },
  ]

  // Admin dashboard statistics
  const adminStats = [
    {
      label: 'Total Users',
      value: '—',
      icon: '◎',
      color: 'bg-indigo-50 text-indigo-700',
    },
    {
      label: 'Workspace Communities',
      value: dashboardLoading ? '...' : dashboardError ? '-' : communities.length,
      icon: '◎',
      color: 'bg-purple-50 text-purple-700',
    },
    {
      label: 'Workspace Decisions',
      value: dashboardLoading ? '...' : dashboardError ? '-' : decisions.length,
      icon: '▤',
      color: 'bg-blue-50 text-blue-700',
    },
  ]

  // Moderator dashboard statistics
  const moderatorStats = [
    {
      label: 'Communities Joined',
      value: dashboardLoading ? '...' : dashboardError ? '-' : joinedCommunities.length,
      icon: '◎',
      color: 'bg-indigo-50 text-indigo-700',
    },
    {
      label: 'Workspace Decisions',
      value: dashboardLoading ? '...' : dashboardError ? '-' : decisions.length,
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

  const stats =
      previewRole === 'ADMIN'
          ? adminStats
          : previewRole === 'COMMUNITY_MODERATOR'
              ? moderatorStats
              : userStats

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

  const notificationCount = activities.length

  // Handle dashboard navigation
  const handleNavigation = (path) => {
    if (path === 'overview') {
      navigate('/dashboard')
    } else if (moduleRoutes[path]) {
      navigate(moduleRoutes[path])
    } else {
      navigate(`/dashboard/${path}`)
    }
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

          {/* Account Information */}
          <div className="mt-auto border-t border-slate-100 pt-5">

            <p className="break-all text-sm font-semibold text-slate-800">
              {user?.email || 'Preview Account'}
            </p>

            <p className="mt-1 text-xs text-slate-500">
              {isAuthenticated
                  ? `Account role: ${user?.role || 'USER'}`
                  : 'Frontend development mode'}
            </p>

            {isAuthenticated && (
                <p className="mt-2 text-xs font-medium text-emerald-600">
                  ● Signed in
                </p>
            )}

            <Link
                to="/"
                className="mt-4 block text-sm font-medium text-indigo-600 hover:text-indigo-700"
            >
              Back to home
            </Link>

          </div>
        </aside>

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

              {/* Notifications */}
              <Link
                  to="/notifications"
                  className="relative rounded-lg border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
              >
                🔔 Notifications

                {notificationCount > 0 && (
                    <span className="ml-2 rounded-full bg-indigo-600 px-2 py-0.5 text-xs text-white">
                                    {notificationCount}
                                </span>
                )}
              </Link>

              {/* Role Preview */}
              <label
                  htmlFor="role-preview"
                  className="text-sm font-medium text-slate-600"
              >
                Preview role
              </label>

              <select
                  id="role-preview"
                  value={previewRole}
                  onChange={(event) => {
                    setPreviewRole(event.target.value)
                    navigate('/dashboard')
                  }}
                  className="max-w-52 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
              >
                <option value="USER">
                  User
                </option>

                <option value="ADMIN">
                  Admin
                </option>

                <option value="COMMUNITY_MODERATOR">
                  Community Moderator
                </option>
              </select>

              {/* Logout Button */}
              {isAuthenticated ? (
                  <button
                      type="button"
                      onClick={handleLogout}
                      className="rounded-lg bg-red-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-red-700"
                  >
                    Logout
                  </button>
              ) : (
                  <Link
                      to="/login"
                      className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-indigo-700"
                  >
                    Sign In
                  </Link>
              )}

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

            {activeSection === 'overview' ? (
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
                    <p role="status" className="mb-5 rounded-lg bg-blue-50 p-4 text-blue-700">
                      Loading dashboard data...
                    </p>
                  )}

                  {dashboardError && (
                    <p role="alert" className="mb-5 rounded-lg bg-red-50 p-4 text-red-700">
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

                  {/* Quick Actions */}
                  <section className="mt-8">

                    <h3 className="text-lg font-bold text-slate-900">
                      Quick Actions
                    </h3>

                    <p className="mt-1 text-sm text-slate-500">
                      Access the DecisionHub workspace modules.
                    </p>

                    <div className="mt-5 grid gap-5 sm:grid-cols-2 xl:grid-cols-3">

                      {quickActions.map((action) => (
                          <Link
                              key={action.path}
                              to={action.path}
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
                          className="text-sm font-semibold text-indigo-600 hover:text-indigo-700"
                      >
                        View All Updates →
                      </Link>

                    </div>

                    {activities.length === 0 ? (

                        <div className="mt-6 rounded-lg border border-dashed border-slate-300 bg-slate-50 p-8 text-center">

                          <p className="font-semibold text-slate-700">
                            No activity yet
                          </p>

                          <p className="mt-2 text-sm text-slate-500">
                            Create a decision, vote in a poll or join a community to get started.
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
                    Workspace statistics are loaded from the backend database. Activity summaries are generated from available workspace data. Role selection is for preview only. Admin management and permanent notifications require further integration.
                  </p>

                </>

            ) : currentModule ? (

                /* Preserve existing dashboard section URLs */
                <section className="rounded-xl border border-slate-200 bg-white p-8 shadow-sm">

                  <h2 className="text-2xl font-bold text-slate-900">
                    {selectedNavigation?.label ||
                        quickActions.find(
                            (action) => action.path === currentModule
                        )?.title ||
                        'Workspace Module'}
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

                /* Preserve teammate's upcoming sections */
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
                      This feature will be implemented in upcoming milestones.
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

                /* Invalid dashboard section */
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