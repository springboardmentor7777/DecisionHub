import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { DecisionProvider } from '../context/DecisionContext'
import DecisionBoard from '../pages/DecisionBoard'

import {
    getDecisions,
    createDecision,
    updateDecision,
    deleteDecision,
} from '../services/decisionService'

vi.mock("../services/communityService", () => ({ getCommunities: async () => [] }))
vi.mock('../services/decisionService', () => ({
    getDecisions: vi.fn(),
    createDecision: vi.fn(),
    updateDecision: vi.fn(),
    deleteDecision: vi.fn(),
}))

const sampleDecision = {
    id: 'decision-1',
    title: 'Best Programming Language',
    visibility: 'PUBLIC',
    pollType: 'SINGLE_CHOICE',
    anonymous: false,
    canEdit: true,
    options: [
        { id: 'option-1', optionText: 'Java' },
        { id: 'option-2', optionText: 'Python' },
    ],
}

function renderBoard() {
    return render(
        <MemoryRouter>
            <DecisionProvider>
                <DecisionBoard />
            </DecisionProvider>
        </MemoryRouter>
    )
}

async function waitForEmptyState() {
    await screen.findByText('No decisions created yet.')
}

async function fillDecision(user) {
    await user.type(
        screen.getByPlaceholderText('Enter decision title'),
        'Best Programming Language'
    )

    const optionInput = screen.getByPlaceholderText(
        'Enter a decision option'
    )

    await user.type(optionInput, 'Java')

    await user.click(
        screen.getByRole('button', {
            name: 'Add',
            exact: true,
        })
    )

    await user.type(optionInput, 'Python')

    await user.click(
        screen.getByRole('button', {
            name: 'Add',
            exact: true,
        })
    )

    await user.click(
        screen.getByRole('button', {
            name: 'Create Decision',
        })
    )
}

beforeEach(() => {
    vi.resetAllMocks()

    getDecisions.mockResolvedValue([])

    createDecision.mockImplementation(async (data) => ({
        ...sampleDecision,
        ...data,
        options: data.options.map((option, index) => ({
            id: `option-${index + 1}`,
            optionText: option,
        })),
    }))

    updateDecision.mockImplementation(async (id, data) => ({
        ...sampleDecision,
        id,
        title: data.title,
        visibility: data.visibility,
    }))

    deleteDecision.mockResolvedValue(undefined)

    vi.spyOn(window, 'scrollTo')
        .mockImplementation(() => {})

    vi.spyOn(window, 'confirm')
        .mockReturnValue(true)
})

afterEach(() => {
    vi.restoreAllMocks()
})

describe('Decision Board Component', () => {

    it('displays the Decision Board page', async () => {
        renderBoard()

        expect(
            screen.getByRole('heading', {
                name: 'Decision Board',
            })
        ).toBeInTheDocument()

        await waitForEmptyState()

        expect(getDecisions).toHaveBeenCalled()
    })

    it('creates a decision with multiple options', async () => {
        const user = userEvent.setup()

        renderBoard()
        await waitForEmptyState()

        await fillDecision(user)

        expect(
            await screen.findByRole('heading', {
                name: 'Best Programming Language',
            })
        ).toBeInTheDocument()

        expect(screen.getByText('Java')).toBeInTheDocument()
        expect(screen.getByText('Python')).toBeInTheDocument()

        expect(createDecision).toHaveBeenCalledWith({
            title: 'Best Programming Language',
            visibility: 'PUBLIC',
            options: ['Java', 'Python'],
            pollType: 'SINGLE_CHOICE',
            anonymous: false,
        })
    })

    it('edits an existing decision', async () => {
        getDecisions.mockResolvedValue([sampleDecision])

        const user = userEvent.setup()

        renderBoard()

        await screen.findByRole('heading', {
            name: 'Best Programming Language',
        })

        await user.click(
            screen.getByRole('button', {
                name: 'Edit',
                exact: true,
            })
        )

        const titleInput = screen.getByPlaceholderText(
            'Enter decision title'
        )

        await user.clear(titleInput)
        await user.type(titleInput, 'Best Career Option')

        await user.click(
            screen.getByRole('button', {
                name: 'Update Decision',
            })
        )

        expect(
            await screen.findByRole('heading', {
                name: 'Best Career Option',
            })
        ).toBeInTheDocument()

        expect(
            screen.queryByRole('heading', {
                name: 'Best Programming Language',
            })
        ).not.toBeInTheDocument()

        expect(updateDecision).toHaveBeenCalledWith(
            'decision-1',
            {
                title: 'Best Career Option',
                visibility: 'PUBLIC',
                options: ['Java', 'Python'],
            }
        )
    })

    it('deletes an existing decision', async () => {
        getDecisions.mockResolvedValue([sampleDecision])

        const user = userEvent.setup()

        renderBoard()

        await screen.findByRole('heading', {
            name: 'Best Programming Language',
        })

        await user.click(
            screen.getByRole('button', {
                name: 'Delete',
                exact: true,
            })
        )

        await waitForEmptyState()

        expect(window.confirm).toHaveBeenCalled()
        expect(deleteDecision).toHaveBeenCalledWith('decision-1')
    })

    it('prevents creating a decision without required details', async () => {
        const user = userEvent.setup()

        renderBoard()
        await waitForEmptyState()

        await user.click(
            screen.getByRole('button', {
                name: 'Create Decision',
            })
        )

        expect(
            screen.getByRole('alert')
        ).toHaveTextContent(
            'Enter a decision title and at least two options.'
        )

        expect(createDecision).not.toHaveBeenCalled()
    })

    it('creates a private decision', async () => {
        const user = userEvent.setup()

        renderBoard()
        await waitForEmptyState()

        await user.selectOptions(
            screen.getByRole('combobox', {
                name: 'Visibility',
            }),
            'PRIVATE'
        )

        await fillDecision(user)

        expect(
            await screen.findByRole('heading', {
                name: 'Best Programming Language',
            })
        ).toBeInTheDocument()

        expect(
            screen.getByText(/PRIVATE.*Single Choice/)
        ).toBeInTheDocument()

        expect(createDecision).toHaveBeenCalledWith(
            expect.objectContaining({
                visibility: 'PRIVATE',
            })
        )
    })

    it('displays the loading state', async () => {
        renderBoard()

        expect(
            screen.getByText('Loading decisions...')
        ).toBeInTheDocument()

        await waitForEmptyState()

        expect(
            screen.queryByText('Loading decisions...')
        ).not.toBeInTheDocument()
    })

    it('displays an API error when loading fails', async () => {
        getDecisions.mockRejectedValue(
            new Error('Network error')
        )

        renderBoard()

        expect(
            await screen.findByRole('alert')
        ).toHaveTextContent('Unable to load decisions.')
    })

    it('creates an anonymous rating-based decision', async () => {
        const user = userEvent.setup()

        renderBoard()
        await waitForEmptyState()

        await user.selectOptions(
            screen.getByRole('combobox', {
                name: 'Voting Type',
            }),
            'RATING_BASED'
        )

        await user.click(
            screen.getByRole('checkbox', {
                name: 'Enable Anonymous Voting',
            })
        )

        await fillDecision(user)

        expect(
            await screen.findByRole('heading', {
                name: 'Best Programming Language',
            })
        ).toBeInTheDocument()

        expect(createDecision).toHaveBeenCalledWith(
            expect.objectContaining({
                pollType: 'RATING_BASED',
                anonymous: true,
            })
        )
    })

    it('hides edit and delete actions for non-owners', async () => {
        getDecisions.mockResolvedValue([
            {
                ...sampleDecision,
                canEdit: false,
            },
        ])

        renderBoard()

        await screen.findByRole('heading', {
            name: 'Best Programming Language',
        })

        expect(
            screen.queryByRole('button', {
                name: 'Edit',
                exact: true,
            })
        ).not.toBeInTheDocument()

        expect(
            screen.queryByRole('button', {
                name: 'Delete',
                exact: true,
            })
        ).not.toBeInTheDocument()
    })
})