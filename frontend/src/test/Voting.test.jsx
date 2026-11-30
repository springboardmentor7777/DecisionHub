import { describe, it, expect, vi, afterEach } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { useEffect } from 'react'

import {
    DecisionProvider,
    useDecisionContext
} from '../context/DecisionContext'

import Voting from '../pages/Voting'

const sampleDecisions = [
    {
        id: 'decision-1',
        title: 'Best Programming Language',
        visibility: 'PUBLIC',
        options: ['Java', 'Python']
    },
    {
        id: 'decision-2',
        title: 'Private Career Decision',
        visibility: 'PRIVATE',
        options: ['Developer', 'Data Analyst']
    }
]

function TestData() {
    const { setDecisions } = useDecisionContext()

    useEffect(() => {
        setDecisions(sampleDecisions)
    }, [setDecisions])

    return <Voting />
}

function renderVoting(withData = true) {
    return render(
        <MemoryRouter>
            <DecisionProvider>
                {withData ? <TestData /> : <Voting />}
            </DecisionProvider>
        </MemoryRouter>
    )
}

async function createPoll(
    user,
    type = 'SINGLE',
    mode = 'PUBLIC',
    decision = 'decision-1'
) {
    const selects = screen.getAllByRole('combobox')

    await user.selectOptions(selects[0], decision)

    await user.type(
        screen.getByPlaceholderText('Enter poll title'),
        'Programming Language Poll'
    )

    await user.selectOptions(selects[1], type)
    await user.selectOptions(selects[2], mode)

    await user.click(
        screen.getByRole('button', {
            name: 'Create Poll'
        })
    )
}

afterEach(() => {
    vi.restoreAllMocks()
})

describe('Voting Component', () => {

    it('displays the voting page and empty state', () => {
        renderVoting(false)

        expect(
            screen.getByRole('heading', {
                name: 'Voting & Polling'
            })
        ).toBeInTheDocument()

        expect(
            screen.getByText(
                'Create a decision before creating a poll.'
            )
        ).toBeInTheDocument()

        expect(
            screen.getByText('No polls created yet.')
        ).toBeInTheDocument()
    })

    it('validates required poll details', async () => {
        const user = userEvent.setup()
        renderVoting()

        await user.click(
            screen.getByRole('button', {
                name: 'Create Poll'
            })
        )

        expect(
            screen.getByText('Please select a decision.')
        ).toBeInTheDocument()

        await user.selectOptions(
            screen.getAllByRole('combobox')[0],
            'decision-1'
        )

        await user.click(
            screen.getByRole('button', {
                name: 'Create Poll'
            })
        )

        expect(
            screen.getByText('Please enter a poll title.')
        ).toBeInTheDocument()
    })

    it('creates a single-choice poll', async () => {
        const user = userEvent.setup()
        renderVoting()

        await createPoll(user)

        expect(
            screen.getByRole('heading', {
                name: 'Programming Language Poll'
            })
        ).toBeInTheDocument()

        expect(
            screen.getByRole('radio', { name: 'Java' })
        ).toBeInTheDocument()

        expect(
            screen.getByRole('radio', { name: 'Python' })
        ).toBeInTheDocument()

        expect(
            screen.getByRole('button', {
                name: 'Submit Vote'
            })
        ).toBeDisabled()
    })

    it('submits a single-choice vote and calculates results', async () => {
        const user = userEvent.setup()
        renderVoting()

        await createPoll(user)

        await user.click(
            screen.getByRole('radio', { name: 'Java' })
        )

        await user.click(
            screen.getByRole('radio', { name: 'Python' })
        )

        expect(
            screen.getByRole('radio', { name: 'Java' })
        ).not.toBeChecked()

        await user.click(
            screen.getByRole('button', {
                name: 'Submit Vote'
            })
        )

        expect(
            screen.getByText('1 vote(s) (100%)')
        ).toBeInTheDocument()

        expect(
            screen.getByText('0 vote(s) (0%)')
        ).toBeInTheDocument()

        expect(
            screen.getByText('Total Participants: 1')
        ).toBeInTheDocument()

        expect(
            screen.getByRole('heading', {
                name: 'Leading Option'
            })
        ).toBeInTheDocument()
    })

    it('prevents repeat voting in the demo poll', async () => {
        const user = userEvent.setup()
        renderVoting()

        await createPoll(user)

        await user.click(
            screen.getByRole('radio', { name: 'Java' })
        )

        await user.click(
            screen.getByRole('button', {
                name: 'Submit Vote'
            })
        )

        expect(
            screen.getByRole('button', {
                name: 'Vote Submitted'
            })
        ).toBeDisabled()

        expect(
            screen.getByRole('radio', { name: 'Java' })
        ).toBeDisabled()

        expect(
            screen.getByRole('radio', { name: 'Python' })
        ).toBeDisabled()

        expect(
            screen.getByText(
                /You cannot vote again in this demo poll/
            )
        ).toBeInTheDocument()
    })

    it('supports multiple-choice voting', async () => {
        const user = userEvent.setup()
        renderVoting()

        await createPoll(user, 'MULTIPLE')

        await user.click(
            screen.getByRole('checkbox', { name: 'Java' })
        )

        await user.click(
            screen.getByRole('checkbox', { name: 'Python' })
        )

        await user.click(
            screen.getByRole('button', {
                name: 'Submit Vote'
            })
        )

        expect(
            screen.getByText('Total Participants: 1')
        ).toBeInTheDocument()

        expect(
            screen.getByText('Total Selections: 2')
        ).toBeInTheDocument()

        expect(
            screen.getAllByText('1 vote(s) (100%)')
        ).toHaveLength(2)

        expect(
            screen.getByRole('heading', {
                name: 'Joint Leading Options'
            })
        ).toBeInTheDocument()
    })

    it('supports rating-based voting and validates ratings', async () => {
        const user = userEvent.setup()
        renderVoting()

        await createPoll(user, 'RATING')

        await user.selectOptions(
            screen.getByLabelText('Rate Java'),
            '5'
        )

        expect(
            screen.getByRole('button', {
                name: 'Submit Vote'
            })
        ).toBeDisabled()

        await user.selectOptions(
            screen.getByLabelText('Rate Python'),
            '3'
        )

        await user.click(
            screen.getByRole('button', {
                name: 'Submit Vote'
            })
        )

        expect(
            screen.getByText('5.0 / 5')
        ).toBeInTheDocument()

        expect(
            screen.getByText('3.0 / 5')
        ).toBeInTheDocument()

        expect(
            screen.getByText('Total Participants: 1')
        ).toBeInTheDocument()
    })

    it('restricts public mode for private decisions', async () => {
        const user = userEvent.setup()
        renderVoting()

        const selects = screen.getAllByRole('combobox')

        await user.selectOptions(
            selects[0],
            'decision-2'
        )

        expect(selects[2]).toHaveValue('PRIVATE')

        expect(
            screen.getByRole('option', {
                name: 'PUBLIC',
                exact: true
            })
        ).toBeDisabled()
    })

    it('creates an anonymous poll preview', async () => {
        const user = userEvent.setup()
        renderVoting()

        await createPoll(user, 'SINGLE', 'ANONYMOUS')

        expect(
            screen.getByText(/Anonymous poll preview/)
        ).toBeInTheDocument()

        expect(
            screen.getByText(
                /Voter identities are not displayed/
            )
        ).toBeInTheDocument()
    })

    it('deletes an existing poll', async () => {
        vi.spyOn(window, 'confirm')
            .mockReturnValue(true)

        const user = userEvent.setup()
        renderVoting()

        await createPoll(user)

        await user.click(
            screen.getByRole('button', {
                name: 'Delete Poll'
            })
        )

        expect(
            screen.getByText('No polls created yet.')
        ).toBeInTheDocument()

        expect(
            screen.getByRole('heading', {
                name: 'Active Polls (0)'
            })
        ).toBeInTheDocument()
    })
})