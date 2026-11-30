import { describe, it, expect } from 'vitest'
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { useEffect } from 'react'

import {
    DecisionProvider,
    useDecisionContext
} from '../context/DecisionContext'

import OptionComparison from '../pages/OptionComparison'

const criteria = [
    'Cost',
    'Benefits',
    'Risk',
    'Time',
    'Convenience',
    'Performance',
    'Ease of Use',
    'Scalability'
]

const sampleDecisions = [
    {
        id: 'decision-1',
        title: 'Best Programming Language',
        visibility: 'PUBLIC',
        options: ['Java', 'Python']
    }
]

function TestData() {
    const { setDecisions } = useDecisionContext()

    useEffect(() => {
        setDecisions(sampleDecisions)
    }, [setDecisions])

    return <OptionComparison />
}

function renderComparison(withData = true) {
    return render(
        <MemoryRouter>
            <DecisionProvider>
                {withData
                    ? <TestData />
                    : <OptionComparison />}
            </DecisionProvider>
        </MemoryRouter>
    )
}

async function selectOptions(user) {
    await user.selectOptions(
        screen.getByRole('combobox'),
        'decision-1'
    )

    await user.click(
        screen.getByRole('checkbox', { name: 'Java' })
    )

    await user.click(
        screen.getByRole('checkbox', { name: 'Python' })
    )
}

async function enterRatings(user, option, rating) {
    for (const criterion of criteria) {
        await user.selectOptions(
            screen.getByLabelText(
                `${option} ${criterion} rating`
            ),
            String(rating)
        )
    }
}

describe('Option Comparison Component', () => {

    it('displays the Option Comparison page', () => {
        renderComparison(false)

        expect(
            screen.getByRole('heading', {
                name: 'Option Comparison'
            })
        ).toBeInTheDocument()

        expect(
            screen.getByText(
                'No decisions available for comparison.'
            )
        ).toBeInTheDocument()
    })

    it('requires at least two selected options', async () => {
        const user = userEvent.setup()
        renderComparison()

        await user.selectOptions(
            screen.getByRole('combobox'),
            'decision-1'
        )

        await user.click(
            screen.getByRole('checkbox', { name: 'Java' })
        )

        expect(
            screen.queryByRole('heading', {
                name: 'Evaluate Options'
            })
        ).not.toBeInTheDocument()

        await user.click(
            screen.getByRole('checkbox', { name: 'Python' })
        )

        expect(
            screen.getByRole('heading', {
                name: 'Evaluate Options'
            })
        ).toBeInTheDocument()
    })

    it('adds and removes a custom criterion', async () => {
        const user = userEvent.setup()
        renderComparison()

        await selectOptions(user)

        await user.type(
            screen.getByPlaceholderText(
                'Enter custom criterion'
            ),
            'Job Opportunities'
        )

        await user.click(
            screen.getByRole('button', {
                name: 'Add Criterion'
            })
        )

        expect(
            screen.getByLabelText(
                'Java Job Opportunities rating'
            )
        ).toBeInTheDocument()

        expect(
            screen.getByLabelText(
                'Python Job Opportunities rating'
            )
        ).toBeInTheDocument()

        await user.click(
            screen.getByRole('button', {
                name: 'Remove Job Opportunities'
            })
        )

        expect(
            screen.queryByLabelText(
                'Java Job Opportunities rating'
            )
        ).not.toBeInTheDocument()
    })

    it('prevents duplicate criteria', async () => {
        const user = userEvent.setup()
        renderComparison()

        await selectOptions(user)

        await user.type(
            screen.getByPlaceholderText(
                'Enter custom criterion'
            ),
            'cost'
        )

        await user.click(
            screen.getByRole('button', {
                name: 'Add Criterion'
            })
        )

        expect(
            screen.getByText(
                'This criterion already exists.'
            )
        ).toBeInTheDocument()
    })

    it('accepts and retains pros and cons', async () => {
        const user = userEvent.setup()
        renderComparison()

        await selectOptions(user)

        const pros = screen.getAllByPlaceholderText(
            'Enter advantages'
        )

        const cons = screen.getAllByPlaceholderText(
            'Enter disadvantages'
        )

        await user.type(pros[0], 'Strong performance')
        await user.type(cons[0], 'Complex syntax')

        await user.click(
            screen.getByRole('checkbox', { name: 'Java' })
        )

        await user.click(
            screen.getByRole('checkbox', { name: 'Java' })
        )

        expect(
            screen.getByDisplayValue('Strong performance')
        ).toBeInTheDocument()

        expect(
            screen.getByDisplayValue('Complex syntax')
        ).toBeInTheDocument()
    })

    it('hides rankings until all ratings are entered', async () => {
        const user = userEvent.setup()
        renderComparison()

        await selectOptions(user)

        await user.selectOptions(
            screen.getByLabelText('Java Cost rating'),
            '5'
        )

        expect(
            screen.queryByRole('heading', {
                name: 'Option Rankings'
            })
        ).not.toBeInTheDocument()

        expect(
            screen.getByText(
                /Complete all ratings to view/
            )
        ).toBeInTheDocument()
    })

    it('calculates scores, percentages and rankings', async () => {
        const user = userEvent.setup()
        renderComparison()

        await selectOptions(user)

        await enterRatings(user, 'Java', 5)
        await enterRatings(user, 'Python', 3)

        const table = screen.getByRole('table')
        const rows = within(table).getAllByRole('row')

        expect(rows[1]).toHaveTextContent('#1')
        expect(rows[1]).toHaveTextContent('Java')
        expect(rows[1]).toHaveTextContent('40 / 40')
        expect(rows[1]).toHaveTextContent('100%')

        expect(rows[2]).toHaveTextContent('#2')
        expect(rows[2]).toHaveTextContent('Python')
        expect(rows[2]).toHaveTextContent('24 / 40')
        expect(rows[2]).toHaveTextContent('60%')
    })

    it('handles equal scores correctly', async () => {
        const user = userEvent.setup()
        renderComparison()

        await selectOptions(user)

        await enterRatings(user, 'Java', 4)
        await enterRatings(user, 'Python', 4)

        const table = screen.getByRole('table')
        const rows = within(table).getAllByRole('row')

        expect(rows[1]).toHaveTextContent('#1')
        expect(rows[2]).toHaveTextContent('#1')

        expect(rows[1]).toHaveTextContent('32 / 40')
        expect(rows[2]).toHaveTextContent('32 / 40')

        expect(
            screen.getByText(/share the highest score/)
        ).toBeInTheDocument()
    })
})