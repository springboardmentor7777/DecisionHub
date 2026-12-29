import {
    render,
    screen,
    within,
    cleanup,
    waitFor,
} from '@testing-library/react'

import userEvent from '@testing-library/user-event'

import {
    describe,
    it,
    expect,
    vi,
    beforeEach,
    afterEach,
} from 'vitest'

import {
    MemoryRouter,
    Routes,
    Route,
} from 'react-router-dom'

import Dashboard from '../pages/Dashboard'
import { DecisionProvider } from '../context/DecisionContext'
import { AuthProvider } from '../context/AuthContext'
import { getDashboardData, getTotalUsers, getCurrentUserProfile } from '../services/dashboardService'

vi.mock('../services/dashboardService', () => ({
    getDashboardData: vi.fn(),
    getTotalUsers: vi.fn(),
    getCurrentUserProfile: vi.fn(),
}))

const STORAGE_KEY = 'decisionhub_auth'

const testUser = {
    email: 'test@example.com',
    role: 'USER',
}

const emptyData = {
    decisions: [],
    communities: [],
    polls: [],
    ballots: {},
}

const sampleData = {
    unread: 8,
    decisions: [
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
    ],

    communities: [
        {
            id: 'community-1',
            name: 'Data Science Developers',
            category: 'Technology',
            joined: true,
            members: 5,
        },
        {
            id: 'community-2',
            name: 'Career Guidance',
            category: 'Career',
            joined: false,
            members: 3,
        },
    ],

    polls: [
        {
            id: 'decision-1',
            title: 'Best Programming Language',
            pollType: 'SINGLE_CHOICE',
            visibility: 'PUBLIC',
            anonymous: false,
        },
        {
            id: 'decision-2',
            title: 'Best Travel Destination',
            pollType: 'SINGLE_CHOICE',
            visibility: 'PUBLIC',
            anonymous: false,
        },
    ],

    ballots: {
        'decision-1': {
            selectedOptionId: 'option-2',
            selectedOptionIds: ['option-2'],
            ratings: {},
        },
    },
}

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

function renderDashboard({
                             seeded = false,
                             role = 'USER',
                             path = '/dashboard',
                             authenticated = true,
                         } = {}) {

    if (authenticated) {
        createSession(role)
    }

    getTotalUsers.mockResolvedValue(9)

    getCurrentUserProfile.mockResolvedValue({
        id: 'test-user-id',
        fullName: 'Test User',
        email: testUser.email,
        role,
    })

    getDashboardData.mockResolvedValue(
        seeded ? sampleData : emptyData
    )

    return render(
        <AuthProvider>
            <DecisionProvider>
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
            </DecisionProvider>
        </AuthProvider>
    )
}

async function waitForDashboard() {
    await waitFor(() => {
        expect(
            screen.queryByText('Loading dashboard data...')
        ).not.toBeInTheDocument()
    })
}

function expectStatistic(label, value) {
    const labelElement = screen.getByText(label, {
        exact: true,
        selector: 'p',
    })

    const card = labelElement.parentElement

    expect(
        within(card).getByText(
            value instanceof RegExp ? value : String(value),
            { exact: true }
        )
    ).toBeInTheDocument()
}

beforeEach(() => {
    vi.resetAllMocks()
    sessionStorage.clear()
})

afterEach(() => {
    cleanup()
    sessionStorage.clear()
})

describe('Dashboard Component', () => {

    // TEST 1: User Dashboard

    it('displays the authenticated user dashboard', async () => {

        renderDashboard()

        await waitForDashboard()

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

        expect(screen.getByRole('button', { name: 'My Profile' })).toBeInTheDocument()

        expect(screen.getByRole('button', { name: 'My Profile' })).toBeInTheDocument()

        expect(
            within(screen.getByRole('banner')).getByText('Role: User')
        ).toBeInTheDocument()

        expect(screen.queryByRole('region', { name: 'Account profile' })).not.toBeInTheDocument()

        expect(getDashboardData).toHaveBeenCalled()
    })


    // TEST 2: Empty workspace statistics

    it('displays zero statistics when workspace is empty', async () => {

        renderDashboard()

        await waitForDashboard()

        expectStatistic('Available Decisions', 0)
        expectStatistic('My Votes', 0)
        expectStatistic('Communities Joined', 0)

        expect(
            screen.getByText('No activity yet')
        ).toBeInTheDocument()
    })


    // TEST 3: Dashboard statistics

    it('calculates dashboard statistics from workspace data', async () => {

        renderDashboard({
            seeded: true,
        })

        await waitForDashboard()

        expectStatistic('Available Decisions', 2)
        expectStatistic('My Votes', 1)
        expectStatistic('Communities Joined', 1)
    })


    // TEST 4: Workspace activities

    it('displays workspace activities', async () => {

        renderDashboard({
            seeded: true,
        })

        await waitForDashboard()

        expect(
            screen.getByText(
                'Available decision: Best Programming Language'
            )
        ).toBeInTheDocument()

        expect(
            screen.getByText(
                'Available decision: Best Travel Destination'
            )
        ).toBeInTheDocument()

        expect(
            screen.getByText(
                'Available poll: Best Programming Language'
            )
        ).toBeInTheDocument()

        expect(
            screen.getByText(
                'Available poll: Best Travel Destination'
            )
        ).toBeInTheDocument()

        expect(
            screen.getByText(
                'Vote submitted: Best Programming Language'
            )
        ).toBeInTheDocument()

        expect(
            screen.getByText(
                'Available community: Data Science Developers'
            )
        ).toBeInTheDocument()
    })


    // TEST 5: Notification count

    it('displays the correct notification count', async () => {

        renderDashboard({
            seeded: true,
        })

        await waitForDashboard()

        const sidebar = screen.getByRole('navigation', {
            name: 'Sidebar navigation',
        })

        const notificationButton = within(sidebar).getByRole(
            'button',
            {
                name: /Notifications/,
            }
        )

        expect(
            within(notificationButton).getByText('8', {
                exact: true,
            })
        ).toBeInTheDocument()

        const header = screen.getByRole('banner')

        const notificationLink = within(header).getByRole(
            'link',
            {
                name: /Notifications/,
            }
        )

        expect(
            within(notificationLink).getByText('8', {
                exact: true,
            })
        ).toBeInTheDocument()
    })


    // TEST 6: User Quick Actions

    it('provides navigation links for all user workspace modules', async () => {

        renderDashboard()

        await waitForDashboard()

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


    // TEST 7: Decision Board navigation

    it('navigates to the decision board from the sidebar', async () => {

        const user = userEvent.setup()

        renderDashboard()

        await waitForDashboard()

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


    // TEST 8: Administrator Dashboard

    it('displays the dashboard for an authenticated administrator', async () => {

        renderDashboard({
            seeded: true,
            role: 'ADMINISTRATOR',
        })

        await waitForDashboard()

        expect(
            screen.getByRole('heading', {
                name: 'Admin Dashboard',
            })
        ).toBeInTheDocument()

        await waitFor(() => expectStatistic('Total Users', 9))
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
            within(sidebar).getByRole('button', {
                name: 'Reports',
            })
        ).toBeInTheDocument()

        expect(
            within(sidebar).getByRole('button', {
                name: 'Settings',
            })
        ).toBeInTheDocument()

        expect(screen.getByRole('button', { name: 'My Profile' })).toBeInTheDocument()

        expect(
            within(screen.getByRole('banner')).getByText(
                'Role: Administrator'
            )
        ).toBeInTheDocument()

        const session = JSON.parse(
            sessionStorage.getItem(STORAGE_KEY)
        )

        expect(session.user.role).toBe('ADMINISTRATOR')
    })


    // TEST 9: Community Moderator Dashboard

    it('displays the dashboard for an authenticated community moderator', async () => {

        renderDashboard({
            seeded: true,
            role: 'COMMUNITY_MODERATOR',
        })

        await waitForDashboard()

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

        expect(screen.getByRole('button', { name: 'My Profile' })).toBeInTheDocument()

        expect(
            within(screen.getByRole('banner')).getByText(
                'Role: Community Moderator'
            )
        ).toBeInTheDocument()

        const session = JSON.parse(
            sessionStorage.getItem(STORAGE_KEY)
        )

        expect(session.user.role).toBe('COMMUNITY_MODERATOR')
    })


    // TEST 10: Logout

    it('clears the session and redirects to login after logout', async () => {

        const user = userEvent.setup()

        renderDashboard()

        await waitForDashboard()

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


    // TEST 11: Loading state

    it('displays loading state before dashboard data arrives', async () => {

        renderDashboard()

        expect(
            screen.getByRole('status')
        ).toHaveTextContent('Loading dashboard data...')

        expectStatistic('Available Decisions', '...')
        expectStatistic('My Votes', '...')
        expectStatistic('Communities Joined', '...')

        await waitForDashboard()

        expectStatistic('Available Decisions', 0)
        expectStatistic('My Votes', 0)
        expectStatistic('Communities Joined', 0)
    })


    // TEST 12: API error handling

    it('displays an error when dashboard API loading fails', async () => {

        getDashboardData.mockRejectedValueOnce(
            new Error('Network error')
        )

        renderDashboard()

        expect(
            await screen.findByRole('alert')
        ).toHaveTextContent(
            'Unable to load dashboard data.'
        )

        expectStatistic('Available Decisions', '-')
        expectStatistic('My Votes', '-')
        expectStatistic('Communities Joined', '-')

        expect(
            screen.queryByText('Loading dashboard data...')
        ).not.toBeInTheDocument()
    })


    // TEST 13: Preview role dropdown removed

    it('does not allow manual role switching from the dashboard', async () => {

        renderDashboard()

        await waitForDashboard()

        expect(
            screen.queryByLabelText(/Preview role/i)
        ).not.toBeInTheDocument()

        expect(
            screen.queryByRole('combobox')
        ).not.toBeInTheDocument()

        const session = JSON.parse(
            sessionStorage.getItem(STORAGE_KEY)
        )

        expect(session.user.role).toBe('USER')
    })


    // TEST 14: Hide admin navigation from normal users

    it('hides administrator navigation from normal users', async () => {

        renderDashboard({
            role: 'USER',
        })

        await waitForDashboard()

        const sidebar = screen.getByRole('navigation', {
            name: 'Sidebar navigation',
        })

        expect(
            within(sidebar).queryByRole('button', {
                name: 'User Management',
            })
        ).not.toBeInTheDocument()

        expect(
            within(sidebar).queryByRole('button', {
                name: 'Reports',
            })
        ).not.toBeInTheDocument()

        expect(
            within(sidebar).queryByRole('button', {
                name: 'Settings',
            })
        ).not.toBeInTheDocument()

        expect(
            screen.queryByRole('link', {
                name: /User Management/,
            })
        ).not.toBeInTheDocument()
    })


    // TEST 15: Block direct admin dashboard URL

    it('denies normal users access to administrator dashboard sections', async () => {

        renderDashboard({
            role: 'USER',
            path: '/dashboard/users',
        })

        await waitForDashboard()

        expect(
            screen.getByRole('heading', {
                name: 'Access Denied',
            })
        ).toBeInTheDocument()

        expect(
            screen.queryByRole('heading', {
                name: 'User Management',
            })
        ).not.toBeInTheDocument()
    })


    // TEST 16: Administrator section access

    it('allows administrators to access the user management section', async () => {

        renderDashboard({
            role: 'ADMINISTRATOR',
            path: '/dashboard/users',
        })

        await waitForDashboard()

        expect(
            screen.getByRole('heading', {
                name: 'User Management',
            })
        ).toBeInTheDocument()

        expect(
            screen.getByText(
                'This section is under development.'
            )
        ).toBeInTheDocument()

        expect(
            screen.queryByRole('heading', {
                name: 'Access Denied',
            })
        ).not.toBeInTheDocument()
    })


    // TEST 17: Moderator cannot access administrator section

    it('denies community moderators access to administrator sections', async () => {

        renderDashboard({
            role: 'COMMUNITY_MODERATOR',
            path: '/dashboard/users',
        })

        await waitForDashboard()

        expect(
            screen.getByRole('heading', {
                name: 'Access Denied',
            })
        ).toBeInTheDocument()

        expect(
            screen.queryByRole('heading', {
                name: 'User Management',
            })
        ).not.toBeInTheDocument()
    })


    // TEST 18: Invalid role

    it('rejects dashboard access for an invalid account role', () => {

        renderDashboard({
            role: 'INVALID_ROLE',
        })

        expect(
            screen.getByRole('heading', {
                name: 'Authentication Required',
            })
        ).toBeInTheDocument()

        expect(
            screen.getByRole('button', {
                name: 'Go to Login',
            })
        ).toBeInTheDocument()

        expect(getDashboardData).not.toHaveBeenCalled()
    })


    // TEST 19: Unauthenticated dashboard access

    it('requires authentication before displaying dashboard data', () => {

        renderDashboard({
            authenticated: false,
        })

        expect(
            screen.getByRole('heading', {
                name: 'Authentication Required',
            })
        ).toBeInTheDocument()

        expect(
            screen.queryByRole('heading', {
                name: 'My Dashboard',
            })
        ).not.toBeInTheDocument()

        expect(getDashboardData).not.toHaveBeenCalled()
    })

})

describe('Dashboard Profile and Admin API', () => {

    it('opens the profile panel and displays account details', async () => {
        const user = userEvent.setup()

        renderDashboard()

        await waitForDashboard()

        await user.click(
            screen.getByRole('button', {
                name: 'My Profile',
            })
        )

        const panel = screen.getByRole('region', {
            name: 'Account profile',
        })

        expect(
            within(panel).getByRole('heading', {
                name: 'My Profile',
            })
        ).toBeInTheDocument()

        expect(
            await within(panel).findByRole('heading', {
                name: 'Test User',
            })
        ).toBeInTheDocument()

        expect(
            within(panel).getAllByText(testUser.email).length
        ).toBeGreaterThan(0)

        expect(
            within(panel).getByText('Signed in')
        ).toBeInTheDocument()

        expect(getCurrentUserProfile).toHaveBeenCalled()
    })

    it('closes the profile panel', async () => {
        const user = userEvent.setup()

        renderDashboard()

        await waitForDashboard()

        await user.click(
            screen.getByRole('button', {
                name: 'My Profile',
            })
        )

        await user.click(
            screen.getByRole('button', {
                name: 'Close profile',
                exact: true,
            })
        )

        expect(
            screen.queryByRole('region', {
                name: 'Account profile',
            })
        ).not.toBeInTheDocument()
    })

    it('loads the total user count for administrators', async () => {
        renderDashboard({
            role: 'ADMINISTRATOR',
        })

        await waitForDashboard()

        await waitFor(() => {
            expectStatistic('Total Users', 9)
        })

        expect(getTotalUsers).toHaveBeenCalled()
    })

    it('does not request administrator user count for normal users', async () => {
        renderDashboard({
            role: 'USER',
        })

        await waitForDashboard()

        expect(getTotalUsers).not.toHaveBeenCalled()

        expect(
            screen.queryByText('Total Users', {
                exact: true,
            })
        ).not.toBeInTheDocument()
    })

})
