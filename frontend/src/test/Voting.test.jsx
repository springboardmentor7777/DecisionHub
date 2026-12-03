import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { DecisionProvider } from '../context/DecisionContext'
import Voting from '../pages/Voting'

import { getDecisions } from '../services/decisionService'
import {
    castVote,
    getVotingResults,
} from '../services/votingService'

vi.mock('../services/decisionService', () => ({
    getDecisions: vi.fn(),
}))

vi.mock('../services/votingService', () => ({
    castVote: vi.fn(),
    getVotingResults: vi.fn(),
}))

const sampleDecision = {
    id: 'decision-1',
    title: 'Best Programming Language',
    visibility: 'PUBLIC',
    pollType: 'SINGLE_CHOICE',
    anonymous: false,
    options: [
        { id: 'option-1', optionText: 'Java' },
        { id: 'option-2', optionText: 'Python' },
    ],
}

function makeResults(overrides = {}) {
    return {
        decisionId: 'decision-1',
        title: 'Best Programming Language',
        totalVotes: 0,
        hasVoted: false,
        selectedOptionId: null,
        selectedOptionIds: [],
        selectedRatings: {},
        pollType: 'SINGLE_CHOICE',
        anonymous: false,
        results: [
            {
                optionId: 'option-1',
                optionText: 'Java',
                voteCount: 0,
                percentage: 0,
                averageRating: null,
            },
            {
                optionId: 'option-2',
                optionText: 'Python',
                voteCount: 0,
                percentage: 0,
                averageRating: null,
            },
        ],
        ...overrides,
    }
}

function renderVoting() {
    return render(
        <MemoryRouter>
            <DecisionProvider>
                <Voting />
            </DecisionProvider>
        </MemoryRouter>
    )
}

async function selectDecision(user) {
    const dropdown = await screen.findByRole(
        'combobox',
        { name: 'Select Decision' }
    )

    await user.selectOptions(dropdown, 'decision-1')

    await screen.findByRole('heading', {
        name: 'Voting Results',
    })
}

function submitButton() {
    return screen.getByRole('button', {
        name: 'Submit Vote',
    })
}

beforeEach(() => {
    vi.resetAllMocks()

    getDecisions.mockResolvedValue([sampleDecision])
    getVotingResults.mockResolvedValue(makeResults())

    castVote.mockImplementation(async (id, payload) => {
        const selected = payload.optionIds ||
            (payload.optionId ? [payload.optionId] : [])

        return makeResults({
            decisionId: id,
            totalVotes: 1,
            hasVoted: true,
            selectedOptionId: payload.optionId || null,
            selectedOptionIds: selected,
            selectedRatings: payload.ratings || {},
            results: sampleDecision.options.map((option) => {
                const rating = payload.ratings?.[option.id]
                const voted = selected.includes(option.id)

                return {
                    optionId: option.id,
                    optionText: option.optionText,
                    voteCount: voted || rating ? 1 : 0,
                    percentage: rating
                        ? rating * 20
                        : voted ? 100 : 0,
                    averageRating: rating || null,
                }
            }),
        })
    })
})

describe('Voting Component', () => {

    it('displays the voting page and empty state', async () => {
        getDecisions.mockResolvedValue([])

        renderVoting()

        expect(
            screen.getByRole('heading', {
                name: 'Voting & Polling',
            })
        ).toBeInTheDocument()

        expect(
            await screen.findByText(
                'No decisions available for voting.'
            )
        ).toBeInTheDocument()

        expect(
            screen.getByRole('link', {
                name: 'Create a Decision',
            })
        ).toHaveAttribute('href', '/decisions')
    })

    it('displays the loading state', async () => {
        renderVoting()

        expect(
            screen.getByText('Loading decisions...')
        ).toBeInTheDocument()

        await screen.findByRole('combobox', {
            name: 'Select Decision',
        })

        expect(
            screen.queryByText('Loading decisions...')
        ).not.toBeInTheDocument()
    })

    it('prevents submission without selecting an option', async () => {
        const user = userEvent.setup()

        renderVoting()
        await selectDecision(user)

        expect(submitButton()).toBeDisabled()
        expect(castVote).not.toHaveBeenCalled()
    })

    it('submits a single-choice vote and displays results', async () => {
        const user = userEvent.setup()

        renderVoting()
        await selectDecision(user)

        await user.click(
            screen.getByRole('radio', { name: 'Java' })
        )

        await user.click(submitButton())

        expect(
            await screen.findByText(
                'Your vote was submitted successfully!'
            )
        ).toBeInTheDocument()

        expect(castVote).toHaveBeenCalledWith(
            'decision-1',
            { optionId: 'option-1' }
        )

        expect(
            screen.getByText('Total Participants: 1')
        ).toBeInTheDocument()

        expect(
            screen.getByText('1 vote(s) (100%)')
        ).toBeInTheDocument()
    })

    it('prevents repeat voting', async () => {
        getVotingResults.mockResolvedValue(
            makeResults({
                totalVotes: 1,
                hasVoted: true,
                selectedOptionId: 'option-1',
            })
        )

        const user = userEvent.setup()

        renderVoting()
        await selectDecision(user)

        expect(
            screen.getByRole('button', {
                name: 'Vote Submitted',
            })
        ).toBeDisabled()

        expect(
            screen.getByText(
                /You have already voted on this decision/
            )
        ).toBeInTheDocument()

        expect(
            screen.getByRole('radio', { name: 'Java' })
        ).toBeDisabled()

        expect(castVote).not.toHaveBeenCalled()
    })

    it('supports multiple-choice voting', async () => {
        getDecisions.mockResolvedValue([
            {
                ...sampleDecision,
                pollType: 'MULTIPLE_CHOICE',
            },
        ])

        getVotingResults.mockResolvedValue(
            makeResults({
                pollType: 'MULTIPLE_CHOICE',
            })
        )

        const user = userEvent.setup()

        renderVoting()
        await selectDecision(user)

        await user.click(
            screen.getByRole('checkbox', { name: 'Java' })
        )

        await user.click(
            screen.getByRole('checkbox', { name: 'Python' })
        )

        await user.click(submitButton())

        await screen.findByText(
            'Your vote was submitted successfully!'
        )

        expect(castVote).toHaveBeenCalledWith(
            'decision-1',
            {
                optionIds: ['option-1', 'option-2'],
            }
        )

        expect(
            screen.getAllByText('1 vote(s) (100%)')
        ).toHaveLength(2)
    })

    it('supports rating-based voting and validates ratings', async () => {
        getDecisions.mockResolvedValue([
            {
                ...sampleDecision,
                pollType: 'RATING_BASED',
            },
        ])

        getVotingResults.mockResolvedValue(
            makeResults({
                pollType: 'RATING_BASED',
            })
        )

        const user = userEvent.setup()

        renderVoting()
        await selectDecision(user)

        expect(submitButton()).toBeDisabled()

        await user.selectOptions(
            screen.getByRole('combobox', { name: 'Java' }),
            '4'
        )

        expect(submitButton()).toBeDisabled()

        await user.selectOptions(
            screen.getByRole('combobox', { name: 'Python' }),
            '5'
        )

        expect(submitButton()).toBeEnabled()

        await user.click(submitButton())

        await screen.findByText(
            'Your vote was submitted successfully!'
        )

        expect(castVote).toHaveBeenCalledWith(
            'decision-1',
            {
                ratings: {
                    'option-1': 4,
                    'option-2': 5,
                },
            }
        )

        expect(
            screen.getByText('5.00 / 5 (100%)')
        ).toBeInTheDocument()

        expect(
            screen.getByText('Highest Rated Option')
        ).toBeInTheDocument()
    })

    it('displays private decision visibility', async () => {
        getDecisions.mockResolvedValue([
            {
                ...sampleDecision,
                visibility: 'PRIVATE',
            },
        ])

        const user = userEvent.setup()

        renderVoting()
        await selectDecision(user)

        expect(
            screen.getAllByText('PRIVATE').length
        ).toBeGreaterThan(0)

        expect(
            screen.queryByRole('option', { name: 'PUBLIC' })
        ).not.toBeInTheDocument()
    })

    it('displays anonymous voting information', async () => {
        getDecisions.mockResolvedValue([
            {
                ...sampleDecision,
                anonymous: true,
            },
        ])

        getVotingResults.mockResolvedValue(
            makeResults({ anonymous: true })
        )

        const user = userEvent.setup()

        renderVoting()
        await selectDecision(user)

        expect(
            screen.getAllByText('Anonymous').length
        ).toBeGreaterThan(0)

        expect(
            screen.getByText(
                /This decision uses anonymous voting/
            )
        ).toBeInTheDocument()
    })

    it('refreshes voting results from the API', async () => {
        const user = userEvent.setup()

        renderVoting()
        await selectDecision(user)

        getVotingResults.mockResolvedValue(
            makeResults({ totalVotes: 2 })
        )

        await user.click(
            screen.getByRole('button', {
                name: 'Refresh Results',
            })
        )

        expect(
            await screen.findByText('Total Participants: 2')
        ).toBeInTheDocument()

        expect(getVotingResults).toHaveBeenCalledTimes(2)
    })

    it('displays an error when decisions fail to load', async () => {
        getDecisions.mockRejectedValue(
            new Error('Network error')
        )

        renderVoting()

        expect(
            await screen.findByRole('alert')
        ).toHaveTextContent('Unable to load decisions.')
    })

    it('displays an error when vote submission fails', async () => {
        castVote.mockRejectedValue(
            new Error('Network error')
        )

        const user = userEvent.setup()

        renderVoting()
        await selectDecision(user)

        await user.click(
            screen.getByRole('radio', { name: 'Java' })
        )

        await user.click(submitButton())

        expect(
            await screen.findByRole('alert')
        ).toHaveTextContent('Unable to submit your vote.')

        await waitFor(() => {
            expect(submitButton()).toBeEnabled()
        })
    })

    it('handles duplicate vote conflict from the backend', async () => {
        castVote.mockRejectedValue({
            response: {
                status: 409,
                data: {
                    message: 'You have already voted.',
                },
            },
        })

        const user = userEvent.setup()

        renderVoting()
        await selectDecision(user)

        getVotingResults.mockResolvedValue(
            makeResults({
                hasVoted: true,
                totalVotes: 1,
                selectedOptionId: 'option-1',
            })
        )

        await user.click(
            screen.getByRole('radio', { name: 'Java' })
        )

        await user.click(submitButton())

        expect(
            await screen.findByRole('alert')
        ).toHaveTextContent('You have already voted.')

        expect(
            await screen.findByRole('button', {
                name: 'Vote Submitted',
            })
        ).toBeDisabled()
    })
})