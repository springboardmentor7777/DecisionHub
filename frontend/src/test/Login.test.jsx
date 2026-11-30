import {
    render,
    screen,
    cleanup,
    waitFor,
    act,
} from '@testing-library/react'

import userEvent from '@testing-library/user-event'

import {
    describe,
    it,
    expect,
    beforeEach,
    afterEach,
    vi,
} from 'vitest'

import {
    MemoryRouter,
    Routes,
    Route,
} from 'react-router-dom'

import Login from '../pages/Login'

import {
    AuthProvider,
    useAuth,
} from '../context/AuthContext'

import { loginUser } from '../services/authService'

// Mock authentication API
vi.mock('../services/authService', () => ({
    loginUser: vi.fn(),
}))

const STORAGE_KEY = 'decisionhub_auth'

const testUser = {
    email: 'test@example.com',
    password: 'TestPassword123',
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

// Test dashboard
function TestDashboard() {
    const { user, isAuthenticated } = useAuth()

    return (
        <div>
            <h1>Dashboard Page</h1>

            <p>{user?.email}</p>

            <p>{user?.role}</p>

            <p>
                {isAuthenticated
                    ? 'Authenticated'
                    : 'Not authenticated'}
            </p>
        </div>
    )
}

// Render Login with required providers
function renderLogin() {
    return render(
        <AuthProvider>
            <MemoryRouter initialEntries={['/login']}>
                <Routes>

                    <Route
                        path="/login"
                        element={<Login />}
                    />

                    <Route
                        path="/dashboard"
                        element={<TestDashboard />}
                    />

                    <Route
                        path="/register"
                        element={<h1>Register Page</h1>}
                    />

                    <Route
                        path="/"
                        element={<h1>Home Page</h1>}
                    />

                </Routes>
            </MemoryRouter>
        </AuthProvider>
    )
}

// Enter login credentials
async function enterCredentials(
    user,
    email = testUser.email,
    password = testUser.password
) {
    await user.type(
        screen.getByLabelText('Email address'),
        email
    )

    await user.type(
        screen.getByLabelText('Password', {
            exact: true,
        }),
        password
    )
}

describe('Login Component', () => {

    beforeEach(() => {
        sessionStorage.clear()
        vi.resetAllMocks()
    })

    afterEach(() => {
        cleanup()
        sessionStorage.clear()
    })

    // Test 1: Login page rendering
    it('displays the login page and form fields', () => {
        renderLogin()

        expect(
            screen.getByRole('heading', {
                name: 'Welcome back',
            })
        ).toBeInTheDocument()

        expect(
            screen.getByLabelText('Email address')
        ).toBeInTheDocument()

        expect(
            screen.getByLabelText('Password', {
                exact: true,
            })
        ).toBeInTheDocument()

        expect(
            screen.getByRole('button', {
                name: 'Sign In',
                exact: true,
            })
        ).toBeInTheDocument()
    })

    // Test 2: Required fields
    it('requires email and password before submission', async () => {
        const user = userEvent.setup()

        renderLogin()

        expect(
            screen.getByLabelText('Email address')
        ).toBeRequired()

        expect(
            screen.getByLabelText('Password', {
                exact: true,
            })
        ).toBeRequired()

        await user.click(
            screen.getByRole('button', {
                name: 'Sign In',
                exact: true,
            })
        )

        expect(loginUser).not.toHaveBeenCalled()
    })

    // Test 3: Successful login
    it('logs in successfully and redirects to the dashboard', async () => {
        const user = userEvent.setup()

        loginUser.mockResolvedValue({
            accessToken: createToken(),
            role: 'USER',
            message: 'Login successful',
        })

        renderLogin()

        await enterCredentials(user)

        await user.click(
            screen.getByRole('button', {
                name: 'Sign In',
                exact: true,
            })
        )

        expect(loginUser).toHaveBeenCalledWith({
            email: testUser.email,
            password: testUser.password,
        })

        expect(
            await screen.findByRole('heading', {
                name: 'Dashboard Page',
            })
        ).toBeInTheDocument()

        expect(
            screen.getByText(testUser.email)
        ).toBeInTheDocument()

        expect(
            screen.getByText('Authenticated', {
                exact: true,
            })
        ).toBeInTheDocument()
    })

    // Test 4: Session storage
    it('stores the authenticated session without storing the password', async () => {
        const user = userEvent.setup()

        const token = createToken()

        loginUser.mockResolvedValue({
            accessToken: token,
            role: 'USER',
        })

        renderLogin()

        await enterCredentials(user)

        await user.click(
            screen.getByRole('button', {
                name: 'Sign In',
                exact: true,
            })
        )

        await screen.findByRole('heading', {
            name: 'Dashboard Page',
        })

        const storedSession = JSON.parse(
            sessionStorage.getItem(STORAGE_KEY)
        )

        expect(storedSession.user.email).toBe(
            testUser.email
        )

        expect(storedSession.user.role).toBe('USER')

        expect(storedSession.token).toBe(token)

        expect(storedSession.user).not.toHaveProperty(
            'password'
        )

        expect(storedSession).not.toHaveProperty(
            'password'
        )
    })

    // Test 5: Invalid credentials
    it('displays an error when credentials are invalid', async () => {
        const user = userEvent.setup()

        loginUser.mockRejectedValue({
            response: {
                data: {
                    message: 'Invalid email or password',
                },
            },
        })

        renderLogin()

        await enterCredentials(
            user,
            testUser.email,
            'WrongPassword123'
        )

        await user.click(
            screen.getByRole('button', {
                name: 'Sign In',
                exact: true,
            })
        )

        expect(
            await screen.findByRole('alert')
        ).toHaveTextContent(
            'Invalid email or password'
        )

        expect(
            screen.getByRole('heading', {
                name: 'Welcome back',
            })
        ).toBeInTheDocument()

        expect(
            sessionStorage.getItem(STORAGE_KEY)
        ).toBeNull()
    })

    // Test 6: Network or server error
    it('displays a fallback message when the API request fails', async () => {
        const user = userEvent.setup()

        loginUser.mockRejectedValue(
            new Error('Network Error')
        )

        renderLogin()

        await enterCredentials(user)

        await user.click(
            screen.getByRole('button', {
                name: 'Sign In',
                exact: true,
            })
        )

        expect(
            await screen.findByRole('alert')
        ).toHaveTextContent(
            'Unable to sign in. Please check your credentials and try again.'
        )

        expect(
            sessionStorage.getItem(STORAGE_KEY)
        ).toBeNull()
    })

    // Test 7: Missing access token
    it('rejects a login response without an access token', async () => {
        const user = userEvent.setup()

        loginUser.mockResolvedValue({
            role: 'USER',
            message: 'Login successful',
        })

        renderLogin()

        await enterCredentials(user)

        await user.click(
            screen.getByRole('button', {
                name: 'Sign In',
                exact: true,
            })
        )

        expect(
            await screen.findByRole('alert')
        ).toHaveTextContent(
            'Login failed. Access token not received.'
        )

        expect(
            sessionStorage.getItem(STORAGE_KEY)
        ).toBeNull()

        expect(
            screen.queryByRole('heading', {
                name: 'Dashboard Page',
            })
        ).not.toBeInTheDocument()
    })

    // Test 8: Loading state
    it('disables the form while the login request is processing', async () => {
        const user = userEvent.setup()

        let resolveLogin

        loginUser.mockImplementation(
            () => new Promise((resolve) => {
                resolveLogin = resolve
            })
        )

        renderLogin()

        await enterCredentials(user)

        await user.click(
            screen.getByRole('button', {
                name: 'Sign In',
                exact: true,
            })
        )

        expect(
            screen.getByRole('button', {
                name: 'Signing in...',
            })
        ).toBeDisabled()

        expect(
            screen.getByLabelText('Email address')
        ).toBeDisabled()

        expect(
            screen.getByLabelText('Password', {
                exact: true,
            })
        ).toBeDisabled()

        expect(loginUser).toHaveBeenCalledTimes(1)

        await act(async () => {
            resolveLogin({
                accessToken: createToken(),
                role: 'USER',
            })
        })

        await waitFor(() => {
            expect(
                screen.getByRole('heading', {
                    name: 'Dashboard Page',
                })
            ).toBeInTheDocument()
        })
    })

    // Test 9: Disabled features
    it('keeps unavailable social login and password reset features disabled', () => {
        renderLogin()

        expect(
            screen.getByRole('button', {
                name: 'Continue with Google',
            })
        ).toBeDisabled()

        expect(
            screen.getByRole('button', {
                name: 'Continue with LinkedIn',
            })
        ).toBeDisabled()

        expect(
            screen.getByRole('button', {
                name: 'Forgot password?',
            })
        ).toBeDisabled()
    })

    // Test 10: Registration navigation
    it('navigates to the registration page', async () => {
        const user = userEvent.setup()

        renderLogin()

        await user.click(
            screen.getByRole('link', {
                name: 'Create account',
            })
        )

        expect(
            screen.getByRole('heading', {
                name: 'Register Page',
            })
        ).toBeInTheDocument()
    })

})