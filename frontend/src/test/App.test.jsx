import {
    render,
    screen,
    cleanup,
} from '@testing-library/react'

import {
    describe,
    it,
    expect,
    beforeEach,
    afterEach,
    vi,
} from 'vitest'

import App from '../App'

// Mock individual pages to test application routing
vi.mock('../pages/Home', () => ({
    default: () => <h1>Home Page</h1>,
}))

vi.mock('../pages/Login', () => ({
    default: () => <h1>Login Page</h1>,
}))

vi.mock('../pages/Register', () => ({
    default: () => <h1>Register Page</h1>,
}))

vi.mock('../pages/Dashboard', () => ({
    default: () => <h1>Dashboard Page</h1>,
}))

vi.mock('../pages/DecisionBoard', () => ({
    default: () => <h1>Decision Board Page</h1>,
}))

vi.mock('../pages/Voting', () => ({
    default: () => <h1>Voting Page</h1>,
}))

vi.mock('../pages/OptionComparison', () => ({
    default: () => <h1>Option Comparison Page</h1>,
}))

vi.mock('../pages/Communities', () => ({
    default: () => <h1>Communities Page</h1>,
}))

vi.mock('../pages/Notifications', () => ({
    default: () => <h1>Notifications Page</h1>,
}))

vi.mock('../services/collaboration', async original => ({
    ...await original(),
    getNotifications: vi.fn().mockResolvedValue([]),
}))

const STORAGE_KEY = 'decisionhub_auth'

const testUser = {
    email: 'test@example.com',
    role: 'USER',
}

// Generate mock JWT token
function createToken(expirySeconds = 900) {
    const header = btoa(
        JSON.stringify({
            alg: 'HS256',
            typ: 'JWT',
        })
    )

    const payload = btoa(
        JSON.stringify({
            sub: testUser.email,
            exp:
                Math.floor(Date.now() / 1000) +
                expirySeconds,
        })
    )

    return `${header}.${payload}.mock-signature`
}

// Create authenticated session
function createSession(expirySeconds = 900) {
    sessionStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({
            user: testUser,
            token: createToken(expirySeconds),
        })
    )
}

// Render the actual App component
function renderApp(path = '/') {
    window.history.replaceState({}, '', path)

    return render(<App />)
}

describe('Application Routing', () => {

    beforeEach(() => {
        sessionStorage.clear()
        window.history.replaceState({}, '', '/')
    })

    afterEach(() => {
        cleanup()
        sessionStorage.clear()
        window.history.replaceState({}, '', '/')
    })

    // Test 1: Public home page
    it('allows unauthenticated users to access the home page', () => {
        renderApp('/')

        expect(
            screen.getByRole('heading', {
                name: 'Home Page',
            })
        ).toBeInTheDocument()
    })

    // Test 2: Public login page
    it('allows unauthenticated users to access the login page', () => {
        renderApp('/login')

        expect(
            screen.getByRole('heading', {
                name: 'Login Page',
            })
        ).toBeInTheDocument()
    })

    // Test 3: Public registration page
    it('allows unauthenticated users to access the registration page', () => {
        renderApp('/register')

        expect(
            screen.getByRole('heading', {
                name: 'Register Page',
            })
        ).toBeInTheDocument()
    })

    // Test 4: Protect dashboard
    it('redirects unauthenticated dashboard access to login', async () => {
        renderApp('/dashboard')

        expect(
            await screen.findByRole('heading', {
                name: 'Login Page',
            })
        ).toBeInTheDocument()

        expect(window.location.pathname).toBe('/login')

        expect(
            screen.queryByRole('heading', {
                name: 'Dashboard Page',
            })
        ).not.toBeInTheDocument()
    })

    // Test 5: Authenticated dashboard access
    it('allows authenticated users to access the dashboard', () => {
        createSession()

        renderApp('/dashboard')

        expect(
            screen.getByRole('heading', {
                name: 'Dashboard Page',
            })
        ).toBeInTheDocument()

        expect(window.location.pathname).toBe('/dashboard')
    })

    // Test 6: Protect all workspace modules
    it('redirects unauthenticated users from all protected modules', async () => {
        const protectedPaths = [
            '/decisions',
            '/voting',
            '/compare',
            '/communities',
            '/notifications',
            '/dashboard/reports',
        ]

        for (const path of protectedPaths) {
            const { unmount } = renderApp(path)

            expect(
                await screen.findByRole('heading', {
                    name: 'Login Page',
                })
            ).toBeInTheDocument()

            expect(window.location.pathname).toBe('/login')

            unmount()
        }
    })

    // Test 7: Authenticated workspace access
    it('allows authenticated users to access all workspace modules', () => {
        createSession()

        const modules = [
            {
                path: '/decisions',
                heading: 'Decision Board Page',
            },
            {
                path: '/voting',
                heading: 'Voting Page',
            },
            {
                path: '/compare',
                heading: 'Option Comparison Page',
            },
            {
                path: '/communities',
                heading: 'Communities Page',
            },
            {
                path: '/notifications',
                heading: 'Notifications Page',
            },
        ]

        for (const { path, heading } of modules) {
            const { unmount } = renderApp(path)

            expect(
                screen.getByRole('heading', {
                    name: heading,
                })
            ).toBeInTheDocument()

            expect(window.location.pathname).toBe(path)

            unmount()
        }
    })

    // Test 8: Dashboard section routing
    it('allows authenticated users to access dashboard sections', () => {
        createSession()

        renderApp('/dashboard/reports')

        expect(
            screen.getByRole('heading', {
                name: 'Dashboard Page',
            })
        ).toBeInTheDocument()

        expect(window.location.pathname).toBe(
            '/dashboard/reports'
        )
    })

    // Test 9: Expired authentication session
    it('redirects users with expired tokens to the login page', async () => {
        createSession(-60)

        renderApp('/dashboard')

        expect(
            await screen.findByRole('heading', {
                name: 'Login Page',
            })
        ).toBeInTheDocument()

        expect(window.location.pathname).toBe('/login')

        expect(
            sessionStorage.getItem(STORAGE_KEY)
        ).toBeNull()
    })

    // Test 10: Invalid URL handling
    it('redirects unknown URLs to the home page', async () => {
        renderApp('/invalid-page')

        expect(
            await screen.findByRole('heading', {
                name: 'Home Page',
            })
        ).toBeInTheDocument()

        expect(window.location.pathname).toBe('/')
    })

})