import { describe, it, expect, vi, afterEach } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'

import { DecisionProvider } from '../context/DecisionContext'
import Communities from '../pages/Communities'

function renderCommunities() {
    return render(
        <MemoryRouter>
            <DecisionProvider>
                <Communities />
            </DecisionProvider>
        </MemoryRouter>
    )
}

async function createCommunity(
    user,
    name = 'Data Science Developers',
    category = 'Technology',
    description = 'Learn Python and Data Science'
) {
    await user.type(
        screen.getByPlaceholderText('Enter community name'),
        name
    )

    await user.selectOptions(
        screen.getByRole('combobox'),
        category
    )

    await user.type(
        screen.getByPlaceholderText('Describe your community'),
        description
    )

    await user.click(
        screen.getByRole('button', {
            name: 'Create Community'
        })
    )
}

afterEach(() => {
    vi.restoreAllMocks()
})

describe('Communities Component', () => {

    it('displays the community page and empty state', () => {
        renderCommunities()

        expect(
            screen.getByRole('heading', {
                name: 'Community Management'
            })
        ).toBeInTheDocument()

        expect(
            screen.getByText('No communities created yet.')
        ).toBeInTheDocument()
    })

    it('validates required community details', async () => {
        const user = userEvent.setup()
        renderCommunities()

        const createButton = screen.getByRole('button', {
            name: 'Create Community'
        })

        await user.click(createButton)

        expect(screen.getByRole('alert')).toHaveTextContent(
            'Please enter a community name.'
        )

        await user.type(
            screen.getByPlaceholderText('Enter community name'),
            'Data Science Developers'
        )

        await user.click(createButton)

        expect(screen.getByRole('alert')).toHaveTextContent(
            'Please select a community category.'
        )

        await user.selectOptions(
            screen.getByRole('combobox'),
            'Technology'
        )

        await user.click(createButton)

        expect(screen.getByRole('alert')).toHaveTextContent(
            'Please enter a community description.'
        )
    })

    it('creates a new community', async () => {
        const user = userEvent.setup()
        renderCommunities()

        await createCommunity(user)

        expect(
            screen.getByRole('heading', {
                name: 'Data Science Developers'
            })
        ).toBeInTheDocument()

        expect(
            screen.getByText('Learn Python and Data Science')
        ).toBeInTheDocument()

        expect(
            screen.getByText('Members: 0')
        ).toBeInTheDocument()

        expect(
            screen.getByText('1 communities found')
        ).toBeInTheDocument()
    })

    it('prevents duplicate community names', async () => {
        const user = userEvent.setup()
        renderCommunities()

        await createCommunity(user)

        await createCommunity(
            user,
            'data science developers'
        )

        expect(screen.getByRole('alert')).toHaveTextContent(
            'A community with this name already exists.'
        )

        expect(
            screen.getByText('1 communities found')
        ).toBeInTheDocument()
    })

    it('joins a community and updates membership count', async () => {
        const user = userEvent.setup()
        renderCommunities()

        await createCommunity(user)

        await user.click(
            screen.getByRole('button', {
                name: 'Join Community'
            })
        )

        expect(
            screen.getByText('Members: 1')
        ).toBeInTheDocument()

        expect(
            screen.getByText('Joined', { exact: true })
        ).toBeInTheDocument()

        expect(
            screen.getByRole('button', {
                name: 'Leave Community'
            })
        ).toBeInTheDocument()
    })

    it('leaves a community and updates membership count', async () => {
        const user = userEvent.setup()
        renderCommunities()

        await createCommunity(user)

        await user.click(
            screen.getByRole('button', {
                name: 'Join Community'
            })
        )

        await user.click(
            screen.getByRole('button', {
                name: 'Leave Community'
            })
        )

        expect(
            screen.getByText('Members: 0')
        ).toBeInTheDocument()

        expect(
            screen.queryByText('Joined', { exact: true })
        ).not.toBeInTheDocument()

        expect(
            screen.getByRole('button', {
                name: 'Join Community'
            })
        ).toBeInTheDocument()
    })

    it('filters communities by category', async () => {
        const user = userEvent.setup()
        renderCommunities()

        await createCommunity(user)

        await createCommunity(
            user,
            'Career Guidance',
            'Career',
            'Placement preparation and career advice'
        )

        await user.click(
            screen.getByRole('button', {
                name: 'Technology',
                exact: true
            })
        )

        expect(
            screen.getByRole('heading', {
                name: 'Data Science Developers'
            })
        ).toBeInTheDocument()

        expect(
            screen.queryByRole('heading', {
                name: 'Career Guidance'
            })
        ).not.toBeInTheDocument()
    })

    it('searches communities and displays no-match state', async () => {
        const user = userEvent.setup()
        renderCommunities()

        await createCommunity(user)

        await createCommunity(
            user,
            'Career Guidance',
            'Career',
            'Placement preparation'
        )

        const searchInput = screen.getByPlaceholderText(
            'Search communities...'
        )

        await user.type(searchInput, 'python')

        expect(
            screen.getByRole('heading', {
                name: 'Data Science Developers'
            })
        ).toBeInTheDocument()

        expect(
            screen.queryByRole('heading', {
                name: 'Career Guidance'
            })
        ).not.toBeInTheDocument()

        await user.clear(searchInput)
        await user.type(searchInput, 'unknown community')

        expect(
            screen.getByText(
                'No communities match your search or filters.'
            )
        ).toBeInTheDocument()
    })

    it('filters joined communities', async () => {
        const user = userEvent.setup()
        renderCommunities()

        await createCommunity(user)

        await user.click(
            screen.getByRole('button', {
                name: 'Join Community'
            })
        )

        await createCommunity(
            user,
            'Career Guidance',
            'Career',
            'Career development'
        )

        await user.click(
            screen.getByRole('checkbox', {
                name: 'Show only my joined communities'
            })
        )

        expect(
            screen.getByRole('heading', {
                name: 'Data Science Developers'
            })
        ).toBeInTheDocument()

        expect(
            screen.queryByRole('heading', {
                name: 'Career Guidance'
            })
        ).not.toBeInTheDocument()
    })

    it('deletes a community after confirmation', async () => {
        vi.spyOn(window, 'confirm').mockReturnValue(true)

        const user = userEvent.setup()
        renderCommunities()

        await createCommunity(user)

        await user.click(
            screen.getByRole('button', {
                name: 'Delete',
                exact: true
            })
        )

        expect(
            screen.getByText('No communities created yet.')
        ).toBeInTheDocument()

        expect(
            screen.getByText('0 communities found')
        ).toBeInTheDocument()
    })
})