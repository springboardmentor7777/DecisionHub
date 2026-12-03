import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { DecisionProvider } from '../context/DecisionContext'
import Communities from '../pages/Communities'

import {
    getCommunities,
    createCommunity,
    joinCommunity,
    leaveCommunity,
    deleteCommunity,
} from '../services/communityService'

vi.mock('../services/communityService', () => ({
    getCommunities: vi.fn(),
    createCommunity: vi.fn(),
    joinCommunity: vi.fn(),
    leaveCommunity: vi.fn(),
    deleteCommunity: vi.fn(),
}))

const technologyCommunity = {
    id: 'community-1',
    name: 'Data Science Learners',
    description: 'Learn data science together',
    category: 'Technology',
    joined: false,
    members: 0,
    canDelete: true,
}

const educationCommunity = {
    id: 'community-2',
    name: 'Education Hub',
    description: 'Share educational resources',
    category: 'Education',
    joined: true,
    members: 5,
    canDelete: false,
}

function renderCommunities() {
    return render(
        <MemoryRouter>
            <DecisionProvider>
                <Communities />
            </DecisionProvider>
        </MemoryRouter>
    )
}

async function waitForEmptyState() {
    await screen.findByText('No communities created yet.')
}

function createButton() {
    return screen.getByRole('button', {
        name: 'Create Community',
        exact: true,
    })
}

async function fillCommunity(
    user,
    name = 'Data Science Learners'
) {
    await user.type(
        screen.getByLabelText('Community Name'),
        name
    )

    await user.selectOptions(
        screen.getByLabelText('Community Category'),
        'Technology'
    )

    await user.type(
        screen.getByLabelText('Community Description'),
        'Learn data science together'
    )
}

beforeEach(() => {
    vi.resetAllMocks()

    getCommunities.mockResolvedValue([])

    createCommunity.mockImplementation(async (data) => ({
        ...technologyCommunity,
        ...data,
    }))

    joinCommunity.mockResolvedValue({
        ...technologyCommunity,
        joined: true,
        members: 1,
    })

    leaveCommunity.mockResolvedValue({
        ...technologyCommunity,
        joined: false,
        members: 0,
    })

    deleteCommunity.mockResolvedValue(undefined)

    vi.spyOn(window, 'confirm').mockReturnValue(true)
})

afterEach(() => {
    vi.restoreAllMocks()
})

describe('Communities Component', () => {

    it('displays the community page and empty state', async () => {
        renderCommunities()

        expect(
            screen.getByRole('heading', {
                name: 'Community Management',
            })
        ).toBeInTheDocument()

        await waitForEmptyState()

        expect(getCommunities).toHaveBeenCalled()
    })

    it('validates required community details', async () => {
        const user = userEvent.setup()

        renderCommunities()
        await waitForEmptyState()

        await user.click(createButton())

        expect(
            screen.getByRole('alert')
        ).toHaveTextContent(
            'Please enter a community name.'
        )

        await user.type(
            screen.getByLabelText('Community Name'),
            'Data Science Learners'
        )

        await user.click(createButton())

        expect(
            screen.getByRole('alert')
        ).toHaveTextContent(
            'Please select a community category.'
        )

        await user.selectOptions(
            screen.getByLabelText('Community Category'),
            'Technology'
        )

        await user.click(createButton())

        expect(
            screen.getByRole('alert')
        ).toHaveTextContent(
            'Please enter a community description.'
        )

        expect(createCommunity).not.toHaveBeenCalled()
    })

    it('creates a new community', async () => {
        const user = userEvent.setup()

        renderCommunities()
        await waitForEmptyState()

        await fillCommunity(user)
        await user.click(createButton())

        expect(
            await screen.findByRole('heading', {
                name: 'Data Science Learners',
            })
        ).toBeInTheDocument()

        expect(
            screen.getByRole('status')
        ).toHaveTextContent(
            'Community created successfully!'
        )

        expect(createCommunity).toHaveBeenCalledWith({
            name: 'Data Science Learners',
            description: 'Learn data science together',
            category: 'Technology',
        })

        expect(
            screen.getByLabelText('Community Name')
        ).toHaveValue('')
    })

    it('prevents duplicate community names', async () => {
        getCommunities.mockResolvedValue([
            technologyCommunity,
        ])

        const user = userEvent.setup()

        renderCommunities()

        await screen.findByRole('heading', {
            name: 'Data Science Learners',
        })

        await fillCommunity(user, 'data science learners')

        await user.click(createButton())

        expect(
            screen.getByRole('alert')
        ).toHaveTextContent(
            'A community with this name already exists.'
        )

        expect(createCommunity).not.toHaveBeenCalled()
    })

    it('joins a community and updates membership count', async () => {
        getCommunities.mockResolvedValue([
            technologyCommunity,
        ])

        const user = userEvent.setup()

        renderCommunities()

        await user.click(
            await screen.findByRole('button', {
                name: 'Join Community',
            })
        )

        expect(
            await screen.findByRole('button', {
                name: 'Leave Community',
            })
        ).toBeInTheDocument()

        expect(
            screen.getByText('Members: 1')
        ).toBeInTheDocument()

        expect(
            screen.getByRole('status')
        ).toHaveTextContent(
            'Community joined successfully!'
        )

        expect(joinCommunity).toHaveBeenCalledWith(
            'community-1'
        )
    })

    it('leaves a community and updates membership count', async () => {
        getCommunities.mockResolvedValue([
            {
                ...technologyCommunity,
                joined: true,
                members: 1,
            },
        ])

        const user = userEvent.setup()

        renderCommunities()

        await user.click(
            await screen.findByRole('button', {
                name: 'Leave Community',
            })
        )

        expect(
            await screen.findByRole('button', {
                name: 'Join Community',
            })
        ).toBeInTheDocument()

        expect(
            screen.getByText('Members: 0')
        ).toBeInTheDocument()

        expect(
            screen.getByRole('status')
        ).toHaveTextContent(
            'Community left successfully!'
        )

        expect(leaveCommunity).toHaveBeenCalledWith(
            'community-1'
        )
    })

    it('filters communities by category', async () => {
        getCommunities.mockResolvedValue([
            technologyCommunity,
            educationCommunity,
        ])

        const user = userEvent.setup()

        renderCommunities()

        await screen.findByRole('heading', {
            name: 'Data Science Learners',
        })

        await user.click(
            screen.getByRole('button', {
                name: 'Education',
                exact: true,
            })
        )

        expect(
            screen.getByRole('heading', {
                name: 'Education Hub',
            })
        ).toBeInTheDocument()

        expect(
            screen.queryByRole('heading', {
                name: 'Data Science Learners',
            })
        ).not.toBeInTheDocument()

        await user.click(
            screen.getByRole('button', {
                name: 'All',
                exact: true,
            })
        )

        expect(
            screen.getByRole('heading', {
                name: 'Data Science Learners',
            })
        ).toBeInTheDocument()
    })

    it('searches communities and displays no-match state', async () => {
        getCommunities.mockResolvedValue([
            technologyCommunity,
            educationCommunity,
        ])

        const user = userEvent.setup()

        renderCommunities()

        await screen.findByRole('heading', {
            name: 'Data Science Learners',
        })

        const searchInput = screen.getByPlaceholderText(
            'Search communities...'
        )

        await user.type(searchInput, 'data science')

        expect(
            screen.getByRole('heading', {
                name: 'Data Science Learners',
            })
        ).toBeInTheDocument()

        expect(
            screen.queryByRole('heading', {
                name: 'Education Hub',
            })
        ).not.toBeInTheDocument()

        await user.clear(searchInput)
        await user.type(searchInput, 'Unknown Community')

        expect(
            screen.getByText(
                'No communities match your search or filters.'
            )
        ).toBeInTheDocument()
    })

    it('filters joined communities', async () => {
        getCommunities.mockResolvedValue([
            technologyCommunity,
            educationCommunity,
        ])

        const user = userEvent.setup()

        renderCommunities()

        await screen.findByRole('heading', {
            name: 'Education Hub',
        })

        await user.click(
            screen.getByRole('checkbox', {
                name: 'Show only my joined communities',
            })
        )

        expect(
            screen.getByRole('heading', {
                name: 'Education Hub',
            })
        ).toBeInTheDocument()

        expect(
            screen.queryByRole('heading', {
                name: 'Data Science Learners',
            })
        ).not.toBeInTheDocument()
    })

    it('deletes a community after confirmation', async () => {
        getCommunities.mockResolvedValue([
            technologyCommunity,
        ])

        const user = userEvent.setup()

        renderCommunities()

        await user.click(
            await screen.findByRole('button', {
                name: 'Delete',
                exact: true,
            })
        )

        await waitForEmptyState()

        expect(window.confirm).toHaveBeenCalledWith(
            'Are you sure you want to delete this community?'
        )

        expect(deleteCommunity).toHaveBeenCalledWith(
            'community-1'
        )

        expect(
            screen.getByRole('status')
        ).toHaveTextContent(
            'Community deleted successfully!'
        )
    })

    it('cancels community deletion', async () => {
        window.confirm.mockReturnValue(false)

        getCommunities.mockResolvedValue([
            technologyCommunity,
        ])

        const user = userEvent.setup()

        renderCommunities()

        await user.click(
            await screen.findByRole('button', {
                name: 'Delete',
                exact: true,
            })
        )

        expect(deleteCommunity).not.toHaveBeenCalled()

        expect(
            screen.getByRole('heading', {
                name: 'Data Science Learners',
            })
        ).toBeInTheDocument()
    })

    it('hides delete action for non-owners', async () => {
        getCommunities.mockResolvedValue([
            educationCommunity,
        ])

        renderCommunities()

        await screen.findByRole('heading', {
            name: 'Education Hub',
        })

        expect(
            screen.queryByRole('button', {
                name: 'Delete',
                exact: true,
            })
        ).not.toBeInTheDocument()
    })

    it('displays the loading state', async () => {
        renderCommunities()

        expect(
            screen.getByText('Loading communities...')
        ).toBeInTheDocument()

        expect(createButton()).toBeDisabled()

        await waitForEmptyState()

        expect(createButton()).toBeEnabled()

        expect(
            screen.queryByText('Loading communities...')
        ).not.toBeInTheDocument()
    })

    it('displays an error when loading communities fails', async () => {
        getCommunities.mockRejectedValue(
            new Error('Network error')
        )

        renderCommunities()

        expect(
            await screen.findByRole('alert')
        ).toHaveTextContent(
            'Unable to load communities.'
        )
    })

    it('displays an error when community creation fails', async () => {
        createCommunity.mockRejectedValue(
            new Error('Network error')
        )

        const user = userEvent.setup()

        renderCommunities()
        await waitForEmptyState()

        await fillCommunity(user)
        await user.click(createButton())

        expect(
            await screen.findByRole('alert')
        ).toHaveTextContent(
            'Unable to create community.'
        )

        expect(
            screen.getByLabelText('Community Name')
        ).toHaveValue('Data Science Learners')

        expect(createButton()).toBeEnabled()
    })

    it('displays an error when joining a community fails', async () => {
        getCommunities.mockResolvedValue([
            technologyCommunity,
        ])

        joinCommunity.mockRejectedValue(
            new Error('Network error')
        )

        const user = userEvent.setup()

        renderCommunities()

        await user.click(
            await screen.findByRole('button', {
                name: 'Join Community',
            })
        )

        expect(
            await screen.findByRole('alert')
        ).toHaveTextContent(
            'Unable to update community membership.'
        )

        expect(
            screen.getByRole('button', {
                name: 'Join Community',
            })
        ).toBeEnabled()

        expect(
            screen.getByText('Members: 0')
        ).toBeInTheDocument()
    })
})