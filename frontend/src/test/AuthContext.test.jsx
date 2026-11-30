import { render, screen, act, cleanup } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { MemoryRouter, Routes, Route, Navigate } from 'react-router-dom'

import { AuthProvider, useAuth } from '../context/AuthContext'

const STORAGE_KEY = 'decisionhub_auth'

const testUser = {
    email: 'test@example.com',
    role: 'USER',
}

// Generate a mock JWT token for testing
function createToken(expiryInSeconds = 900) {
    const header = btoa(
        JSON.stringify({
            alg: 'HS256',
            typ: 'JWT',
        })
    )

    const payload = btoa(
        JSON.stringify({
            sub: testUser.email,
            role: testUser.role,
            exp: Math.floor(Date.now() / 1000) + expiryInSeconds,
        })
    )

    return `${header}.${payload}.mock-signature`
}

// Test component for authentication context
function TestComponent({ accessToken }) {
    const {
        user,
        token,
        isAuthenticated,
        login,
        logout,
    } = useAuth()

    return (
        <div>
            <p data-testid="auth-status">
                {isAuthenticated ? 'Authenticated' : 'Not authenticated'}
            </p>

            <p data-testid="user-email">
                {user?.email || 'No user'}
            </p>

            <p data-testid="user-role">
                {user?.role || 'No role'}
            </p>

            <p data-testid="token-status">
                {token ? 'Token available' : 'No token'}
            </p>

            <button
                type="button"
                onClick={() => login(testUser, accessToken)}
            >
                Test Login
            </button>

            <button
                type="button"
                onClick={logout}
            >
                Test Logout
            </button>
        </div>
    )
}

// Render authentication context
function renderAuth(accessToken = createToken()) {
    return render(
        <AuthProvider>
            <TestComponent accessToken={accessToken} />
        </AuthProvider>
    )
}

// Test-only protected route
function TestProtectedRoute() {
    const { isAuthenticated } = useAuth()

    return isAuthenticated
        ? <h1>Protected Dashboard</h1>
        : <Navigate to="/login" replace />
}

// Render protected route
function renderProtectedRoute() {
    return render(
        <AuthProvider>
            <MemoryRouter initialEntries={['/dashboard']}>
                <Routes>
                    <Route
                        path="/dashboard"
                        element={<TestProtectedRoute />}
                    />

                    <Route
                        path="/login"
                        element={<h1>Login Page</h1>}
                    />
                </Routes>
            </MemoryRouter>
        </AuthProvider>
    )
}

describe('Authentication Context', () => {

    beforeEach(() => {
        sessionStorage.clear()
    })

    afterEach(() => {
        cleanup()
        sessionStorage.clear()
        vi.useRealTimers()
    })

    // Test 1
    it('starts with an unauthenticated user', () => {
        renderAuth()

        expect(
            screen.getByTestId('auth-status')
        ).toHaveTextContent('Not authenticated')

        expect(
            screen.getByTestId('user-email')
        ).toHaveTextContent('No user')

        expect(
            screen.getByTestId('token-status')
        ).toHaveTextContent('No token')
    })

    // Test 2
    it('stores user information after login', async () => {
        const user = userEvent.setup()

        renderAuth()

        await user.click(
            screen.getByRole('button', { name: 'Test Login' })
        )

        expect(
            screen.getByTestId('auth-status')
        ).toHaveTextContent('Authenticated')

        expect(
            screen.getByTestId('user-email')
        ).toHaveTextContent(testUser.email)

        expect(
            screen.getByTestId('user-role')
        ).toHaveTextContent('USER')

        expect(
            screen.getByTestId('token-status')
        ).toHaveTextContent('Token available')
    })

    // Test 3
    it('saves the login session in sessionStorage', async () => {
        const user = userEvent.setup()
        const token = createToken()

        renderAuth(token)

        await user.click(
            screen.getByRole('button', { name: 'Test Login' })
        )

        const storedSession = JSON.parse(
            sessionStorage.getItem(STORAGE_KEY)
        )

        expect(storedSession.user).toEqual(testUser)
        expect(storedSession.token).toBe(token)
        expect(storedSession.user).not.toHaveProperty('password')
        expect(storedSession).not.toHaveProperty('password')
    })

    // Test 4
    it('clears user information and token after logout', async () => {
        const user = userEvent.setup()

        renderAuth()

        await user.click(
            screen.getByRole('button', { name: 'Test Login' })
        )

        await user.click(
            screen.getByRole('button', { name: 'Test Logout' })
        )

        expect(
            screen.getByTestId('auth-status')
        ).toHaveTextContent('Not authenticated')

        expect(
            screen.getByTestId('user-email')
        ).toHaveTextContent('No user')

        expect(
            screen.getByTestId('token-status')
        ).toHaveTextContent('No token')

        expect(
            sessionStorage.getItem(STORAGE_KEY)
        ).toBeNull()
    })

    // Test 5
    it('restores a valid session after remounting', async () => {
        const user = userEvent.setup()

        const { unmount } = renderAuth()

        await user.click(
            screen.getByRole('button', { name: 'Test Login' })
        )

        // Simulate page refresh by remounting the provider
        unmount()

        renderAuth()

        expect(
            screen.getByTestId('auth-status')
        ).toHaveTextContent('Authenticated')

        expect(
            screen.getByTestId('user-email')
        ).toHaveTextContent(testUser.email)
    })

    // Test 6
    it('does not restore a session after logout', async () => {
        const user = userEvent.setup()

        const { unmount } = renderAuth()

        await user.click(
            screen.getByRole('button', { name: 'Test Login' })
        )

        await user.click(
            screen.getByRole('button', { name: 'Test Logout' })
        )

        unmount()

        renderAuth()

        expect(
            screen.getByTestId('auth-status')
        ).toHaveTextContent('Not authenticated')

        expect(
            sessionStorage.getItem(STORAGE_KEY)
        ).toBeNull()
    })

    // Test 7
    it('rejects an expired JWT session', () => {
        const expiredToken = createToken(-60)

        sessionStorage.setItem(
            STORAGE_KEY,
            JSON.stringify({
                user: testUser,
                token: expiredToken,
            })
        )

        renderAuth()

        expect(
            screen.getByTestId('auth-status')
        ).toHaveTextContent('Not authenticated')

        expect(
            sessionStorage.getItem(STORAGE_KEY)
        ).toBeNull()
    })

    // Test 8
    it('automatically logs out when the JWT expires', () => {
        vi.useFakeTimers()

        const shortLivedToken = createToken(5)

        sessionStorage.setItem(
            STORAGE_KEY,
            JSON.stringify({
                user: testUser,
                token: shortLivedToken,
            })
        )

        renderAuth(shortLivedToken)

        expect(
            screen.getByTestId('auth-status')
        ).toHaveTextContent('Authenticated')

        act(() => {
            vi.advanceTimersByTime(6000)
        })

        expect(
            screen.getByTestId('auth-status')
        ).toHaveTextContent('Not authenticated')

        expect(
            screen.getByTestId('user-email')
        ).toHaveTextContent('No user')

        expect(
            screen.getByTestId('token-status')
        ).toHaveTextContent('No token')

        expect(
            sessionStorage.getItem(STORAGE_KEY)
        ).toBeNull()
    })
    // Test 9
    it('redirects unauthenticated users to the login page', async () => {
        renderProtectedRoute()

        expect(
            await screen.findByRole('heading', {
                name: 'Login Page',
            })
        ).toBeInTheDocument()

        expect(
            screen.queryByRole('heading', {
                name: 'Protected Dashboard',
            })
        ).not.toBeInTheDocument()
    })

    // Test 10
    it('allows authenticated users to access protected pages', () => {
        sessionStorage.setItem(
            STORAGE_KEY,
            JSON.stringify({
                user: testUser,
                token: createToken(),
            })
        )

        renderProtectedRoute()

        expect(
            screen.getByRole('heading', {
                name: 'Protected Dashboard',
            })
        ).toBeInTheDocument()

        expect(
            screen.queryByRole('heading', {
                name: 'Login Page',
            })
        ).not.toBeInTheDocument()
    })

})