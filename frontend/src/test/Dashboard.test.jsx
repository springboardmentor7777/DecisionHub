import { useEffect } from 'react'
import {
    render,
    screen,
    within,
    cleanup,
} from '@testing-library/react'

import userEvent from '@testing-library/user-event'

import {
    describe,
    it,
    expect,
    beforeEach,
    afterEach,
} from 'vitest'

import {
    MemoryRouter,
    Routes,
    Route,
} from 'react-router-dom'

import Dashboard from '../pages/Dashboard'

import {
    DecisionProvider,
    useDecisionContext,
} from '../context/DecisionContext'

import { AuthProvider } from '../context/AuthContext'

const STORAGE_KEY = 'decisionhub_auth'

const testUser = {
    email: 'test@example.com',
    role: 'USER',
}

// Generate mock JWT token
function createToken() {
    const header = btoa(
        JSON.stringify({
            alg: 'HS256',
            typ: 'JWT',
        })
    )

    const payload = btoa(
        JSON.stringify({
            sub: testUser.email,
            exp: Math.floor(Date.now() / 1000) + 900,
        })
    )

    return `${header}.${payload}.mock-signature`
}

// Create authenticated test session
function createSession(role = 'USER') {
    sessionStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({
            user: {
                ...testUser,
                role,
            },
            token: createToken(),
        })
    )
}

// Sample workspace data
function TestData({ children, seeded }) {
    const {
        setDecisions,
        setCommunities,
        setPolls,
        setBallots,
    } = useDecisionContext()

    useEffect(() => {
        if (!seeded) return

        setDecisions([
            {
                id: 'decision-1',
                title: 'Best Programming Language',
                visibility: 'PUBLIC',
                options: ['Java', 'Python'],
            },
            {
                id: 'decision-2',
                title: 'Best Travel Destination',
                visibility: 'PUBLIC',
                options: ['Goa', 'Kerala'],
            },
        ])

        setCommunities([
            {
                id: 'community-1',
                name: 'Data Science Developers',
                category: 'Technology',
                joined: true,
            },
            {
                id: 'community-2',
                name: 'Career Guidance',
                category: 'Career',
                joined: false,
            },
        ])

        setPolls([
            {
                id: 'poll-1',
                title: 'Choose Best Language',
                decisionId: 'decision-1',
            },
        ])

        setBallots({
            'poll-1': 'Python',
        })

    }, [
        seeded,
        setDecisions,
        setCommunities,
        setPolls,
        setBallots,
    ])

    return children
}

// Render Dashboard with required providers
function renderDashboard({
                             seeded = false,
                             role = 'USER',
                             path = '/dashboard',
                         } = {}) {

    createSession(role)

    return render(
        <AuthProvider>
            <DecisionProvider>
                <TestData seeded={seeded}>
                    <MemoryRouter initialEntries={[path]}>
                        <Routes>

                            <Route
                                path="/dashboard"
                                element={<Dashboard />}
                            />

                            <Route
                                path="/dashboard/:section"
                                element={<Dashboard />}
                            />

                            <Route
                                path="/decisions"
                                element={<h1>Decision Board Page</h1>}
                            />

                            <Route
                                path="/compare"
                                element={<h1>Option Comparison Page</h1>}
                            />

                            <Route
                                path="/voting"
                                element={<h1>Voting Page</h1>}
                            />

                            <Route
                                path="/communities"
                                element={<h1>Communities Page</h1>}
                            />

                            <Route
                                path="/notifications"
                                element={<h1>Notifications Page</h1>}
                            />

                            <Route
                                path="/login"
                                element={<h1>Login Page</h1>}
                            />

                            <Route
                                path="/"
                                element={<h1>Home Page</h1>}
                            />

                        </Routes>
                    </MemoryRouter>
                </TestData>
            </DecisionProvider>
        </AuthProvider>
    )
}

// Verify individual dashboard statistics
// Corrected selector to avoid duplicate text matches
function expectStatistic(label, value) {
    const labelElement = screen.getByText(label, {
        exact: true,
        selector: 'p',
    })

    const card = labelElement.parentElement

    expect(
        within(card).getByText(String(value), {
            exact: true,
        })
    ).toBeInTheDocument()
}

describe('Dashboard Component', () => {

    beforeEach(() => {
        sessionStorage.clear()
    })

    afterEach(() => {
        cleanup()
        sessionStorage.clear()
    })

    // Test 1: Dashboard rendering
    it('displays the user dashboard', () => {
        renderDashboard()

        expect(
            screen.getByRole('heading', {
                name: 'My Dashboard',
            })
        ).toBeInTheDocument()

        expect(
            screen.getByRole('heading', {
                name: 'Overview',
            })
        ).toBeInTheDocument()

        expect(
            screen.getByText(testUser.email)
        ).toBeInTheDocument()

        expect(
            screen.getByText('Account role: USER')
        ).toBeInTheDocument()

        expect(
            screen.getByText(/Signed in/)
        ).toBeInTheDocument()
    })

    // Test 2: Empty dashboard statistics
    it('displays zero statistics when workspace is empty', () => {
        renderDashboard()

        expectStatistic('Available Decisions', 0)
        expectStatistic('My Votes', 0)
        expectStatistic('Communities Joined', 0)

        expect(
            screen.getByText('No activity yet')
        ).toBeInTheDocument()
    })

    // Test 3: Dynamic statistics
    it('calculates dashboard statistics from workspace data', () => {
        renderDashboard({
            seeded: true,
        })

        expectStatistic('Available Decisions', 2)
        expectStatistic('My Votes', 1)
        expectStatistic('Communities Joined', 1)
    })

    // Test 4: Activity summary
    it('displays workspace activities', () => {
        renderDashboard({
            seeded: true,
        })

        expect(
            screen.getByText(
                'Decision created: Best Programming Language'
            )
        ).toBeInTheDocument()

        expect(
            screen.getByText(
                'Decision created: Best Travel Destination'
            )
        ).toBeInTheDocument()

        expect(
            screen.getByText(
                'Poll created: Choose Best Language'
            )
        ).toBeInTheDocument()

        expect(
            screen.getByText(
                'Vote submitted: Choose Best Language'
            )
        ).toBeInTheDocument()

        expect(
            screen.getByText(
                'Community created: Data Science Developers'
            )
        ).toBeInTheDocument()
    })

    // Test 5: Notification count
    it('displays the correct notification count', () => {
        renderDashboard({
            seeded: true,
        })

        const sidebar = screen.getByRole('navigation', {
            name: 'Sidebar navigation',
        })

        const notificationButton = within(sidebar).getByRole(
            'button',
            {
                name: /Notifications/,
            }
        )

        expect(notificationButton).toHaveTextContent('7')

        const header = screen.getByRole('banner')

        const notificationLink = within(header).getByRole(
            'link',
            {
                name: /Notifications/,
            }
        )

        expect(notificationLink).toHaveTextContent('7')
    })

    // Test 6: Quick action links
    it('provides navigation links for all workspace modules', () => {
        renderDashboard()

        const modules = [
            {
                name: /Decision Board/,
                path: '/decisions',
            },
            {
                name: /Option Comparison/,
                path: '/compare',
            },
            {
                name: /Voting & Polling/,
                path: '/voting',
            },
            {
                name: /Communities Create, discover/,
                path: '/communities',
            },
            {
                name: /Notifications View your decision/,
                path: '/notifications',
            },
        ]

        modules.forEach(({ name, path }) => {
            expect(
                screen.getByRole('link', { name })
            ).toHaveAttribute('href', path)
        })
    })

    // Test 7: Sidebar navigation
    it('navigates to the decision board from the sidebar', async () => {
        const user = userEvent.setup()

        renderDashboard()

        const sidebar = screen.getByRole('navigation', {
            name: 'Sidebar navigation',
        })

        await user.click(
            within(sidebar).getByRole('button', {
                name: 'My Decisions',
            })
        )

        expect(
            screen.getByRole('heading', {
                name: 'Decision Board Page',
            })
        ).toBeInTheDocument()
    })

    // Test 8: Admin role preview
    it('switches to admin dashboard without changing the account role', async () => {
        const user = userEvent.setup()

        renderDashboard({
            seeded: true,
        })

        await user.selectOptions(
            screen.getByLabelText('Preview role'),
            'ADMIN'
        )

        expect(
            screen.getByRole('heading', {
                name: 'Admin Dashboard',
            })
        ).toBeInTheDocument()

        expectStatistic('Total Users', '—')
        expectStatistic('Workspace Communities', 2)
        expectStatistic('Workspace Decisions', 2)

        const sidebar = screen.getByRole('navigation', {
            name: 'Sidebar navigation',
        })

        expect(
            within(sidebar).getByRole('button', {
                name: 'User Management',
            })
        ).toBeInTheDocument()

        expect(
            screen.getByText('Account role: USER')
        ).toBeInTheDocument()
    })

    // Test 9: Moderator role preview
    it('switches to the community moderator dashboard', async () => {
        const user = userEvent.setup()

        renderDashboard({
            seeded: true,
        })

        await user.selectOptions(
            screen.getByLabelText('Preview role'),
            'COMMUNITY_MODERATOR'
        )

        expect(
            screen.getByRole('heading', {
                name: 'Moderator Dashboard',
            })
        ).toBeInTheDocument()

        expectStatistic('Communities Joined', 1)
        expectStatistic('Workspace Decisions', 2)
        expectStatistic('Pending Discussions', '—')

        const sidebar = screen.getByRole('navigation', {
            name: 'Sidebar navigation',
        })

        expect(
            within(sidebar).getByRole('button', {
                name: 'Moderation',
            })
        ).toBeInTheDocument()

        expect(
            within(sidebar).getByRole('button', {
                name: 'Discussions',
            })
        ).toBeInTheDocument()
    })

    // Test 10: Logout functionality
    it('clears the session and redirects to login after logout', async () => {
        const user = userEvent.setup()

        renderDashboard()

        await user.click(
            screen.getByRole('button', {
                name: 'Logout',
            })
        )

        expect(
            screen.getByRole('heading', {
                name: 'Login Page',
            })
        ).toBeInTheDocument()

        expect(
            sessionStorage.getItem(STORAGE_KEY)
        ).toBeNull()

        expect(
            screen.queryByRole('heading', {
                name: 'My Dashboard',
            })
        ).not.toBeInTheDocument()
    })

})