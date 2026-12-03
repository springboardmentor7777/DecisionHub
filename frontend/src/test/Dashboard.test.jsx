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
import { getDashboardData } from '../services/dashboardService'

vi.mock('../services/dashboardService', () => ({
    getDashboardData: vi.fn(),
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
                         } = {}) {
    createSession(role)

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

    it('displays the user dashboard', async () => {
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

        expect(
            screen.getByText(testUser.email)
        ).toBeInTheDocument()

        expect(
            screen.getByText('Account role: USER')
        ).toBeInTheDocument()

        expect(
            screen.getByText(/Signed in/)
        ).toBeInTheDocument()

        expect(getDashboardData).toHaveBeenCalled()
    })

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

    it('calculates dashboard statistics from workspace data', async () => {
        renderDashboard({
            seeded: true,
        })

        await waitForDashboard()

        expectStatistic('Available Decisions', 2)
        expectStatistic('My Votes', 1)
        expectStatistic('Communities Joined', 1)
    })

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

    it('provides navigation links for all workspace modules', async () => {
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

    it('switches to admin dashboard without changing the account role', async () => {
        const user = userEvent.setup()

        renderDashboard({
            seeded: true,
        })

        await waitForDashboard()

        await user.selectOptions(
            screen.getByLabelText('Preview role'),
            'ADMIN'
        )

        expect(
            screen.getByRole('heading', {
                name: 'Admin Dashboard',
            })
        ).toBeInTheDocument()

        expectStatistic('Total Users', /^(—|â€”|-)$/)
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

        const session = JSON.parse(
            sessionStorage.getItem(STORAGE_KEY)
        )

        expect(session.user.role).toBe('USER')
    })

    it('switches to the community moderator dashboard', async () => {
        const user = userEvent.setup()

        renderDashboard({
            seeded: true,
        })

        await waitForDashboard()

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
        expectStatistic('Pending Discussions', /^(—|â€”|-)$/)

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

        expect(
            screen.getByText('Account role: USER')
        ).toBeInTheDocument()
    })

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
})