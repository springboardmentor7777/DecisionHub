import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { DecisionProvider } from '../context/DecisionContext'
import OptionComparison from '../pages/OptionComparison'

import { getDecisions } from '../services/decisionService'
import {
    getComparison,
    saveComparison,
} from '../services/comparisonService'

vi.mock('../services/decisionService', () => ({
    getDecisions: vi.fn(),
}))

vi.mock('../services/comparisonService', () => ({
    getComparison: vi.fn(),
    saveComparison: vi.fn(),
}))

const sampleDecision = {
    id: 'decision-1',
    title: 'Best Programming Language',
    visibility: 'PUBLIC',
    canEdit: true,
    options: [
        { id: 'option-1', optionText: 'Java' },
        { id: 'option-2', optionText: 'Python' },
    ],
}

function makeComparison(overrides = {}) {
    return {
        decisionId: 'decision-1',
        title: 'Best Programming Language',
        canEdit: true,
        criteria: ['Cost', 'Performance'],
        evaluations: [
            {
                optionId: 'option-1',
                optionText: 'Java',
                ratings: {},
                pros: '',
                cons: '',
            },
            {
                optionId: 'option-2',
                optionText: 'Python',
                ratings: {},
                pros: '',
                cons: '',
            },
        ],
        rankings: [],
        ...overrides,
    }
}

function renderComparison() {
    return render(
        <MemoryRouter>
            <DecisionProvider>
                <OptionComparison />
            </DecisionProvider>
        </MemoryRouter>
    )
}

async function chooseDecision(user) {
    await screen.findByRole('option', {
        name: 'Best Programming Language',
    })

    await user.selectOptions(
        screen.getByRole('combobox', {
            name: 'Choose a decision',
        }),
        'decision-1'
    )

    await screen.findByRole('checkbox', {
        name: 'Java',
    })
}

async function selectBothOptions(user) {
    await user.click(
        screen.getByRole('checkbox', { name: 'Java' })
    )

    await user.click(
        screen.getByRole('checkbox', { name: 'Python' })
    )
}

async function enterRatings(
    user,
    javaCost = '4',
    javaPerformance = '5',
    pythonCost = '5',
    pythonPerformance = '5'
) {
    const ratings = {
        'Java Cost': javaCost,
        'Java Performance': javaPerformance,
        'Python Cost': pythonCost,
        'Python Performance': pythonPerformance,
    }

    for (const [name, value] of Object.entries(ratings)) {
        await user.selectOptions(
            screen.getByRole('combobox', { name }),
            value
        )
    }
}

function saveButton() {
    return screen.getByRole('button', {
        name: 'Save Comparison',
    })
}

function savedResponse(tied = false) {
    return makeComparison({
        evaluations: [
            {
                optionId: 'option-1',
                optionText: 'Java',
                ratings: {
                    Cost: tied ? 5 : 4,
                    Performance: 5,
                },
                pros: '',
                cons: '',
            },
            {
                optionId: 'option-2',
                optionText: 'Python',
                ratings: {
                    Cost: 5,
                    Performance: 5,
                },
                pros: '',
                cons: '',
            },
        ],
        rankings: [
            {
                optionId: 'option-2',
                optionText: 'Python',
                rank: 1,
                totalScore: 10,
                maxScore: 10,
                percentage: 100,
            },
            {
                optionId: 'option-1',
                optionText: 'Java',
                rank: tied ? 1 : 2,
                totalScore: tied ? 10 : 9,
                maxScore: 10,
                percentage: tied ? 100 : 90,
            },
        ],
    })
}

beforeEach(() => {
    vi.resetAllMocks()

    getDecisions.mockResolvedValue([sampleDecision])

    getComparison.mockResolvedValue(makeComparison())

    saveComparison.mockResolvedValue(savedResponse())
})

describe('Option Comparison Component', () => {

    it('displays the Option Comparison page', async () => {
        renderComparison()

        expect(
            screen.getByRole('heading', {
                name: 'Compare Options',
            })
        ).toBeInTheDocument()

        expect(
            await screen.findByRole('option', {
                name: 'Best Programming Language',
            })
        ).toBeInTheDocument()

        expect(getDecisions).toHaveBeenCalled()
    })

    it('requires at least two selected options', async () => {
        const user = userEvent.setup()

        renderComparison()
        await chooseDecision(user)

        expect(saveButton()).toBeDisabled()

        await user.click(
            screen.getByRole('checkbox', { name: 'Java' })
        )

        expect(saveButton()).toBeDisabled()

        expect(
            screen.getByText(/1 options selected/)
        ).toBeInTheDocument()

        expect(saveComparison).not.toHaveBeenCalled()
    })

    it('adds and removes a custom criterion', async () => {
        const user = userEvent.setup()

        renderComparison()
        await chooseDecision(user)

        await user.type(
            screen.getByRole('textbox', {
                name: 'Custom criterion',
            }),
            'Community Support'
        )

        await user.click(
            screen.getByRole('button', {
                name: 'Add Criterion',
            })
        )

        expect(
            screen.getByRole('button', {
                name: 'Remove Community Support',
            })
        ).toBeInTheDocument()

        await user.click(
            screen.getByRole('button', {
                name: 'Remove Community Support',
            })
        )

        expect(
            screen.queryByRole('button', {
                name: 'Remove Community Support',
            })
        ).not.toBeInTheDocument()
    })

    it('prevents duplicate criteria', async () => {
        const user = userEvent.setup()

        renderComparison()
        await chooseDecision(user)

        await user.type(
            screen.getByRole('textbox', {
                name: 'Custom criterion',
            }),
            'cost'
        )

        await user.click(
            screen.getByRole('button', {
                name: 'Add Criterion',
            })
        )

        expect(
            screen.getByRole('alert')
        ).toHaveTextContent(
            'This criterion already exists.'
        )
    })

    it('accepts and retains pros and cons', async () => {
        const user = userEvent.setup()

        renderComparison()
        await chooseDecision(user)
        await selectBothOptions(user)

        const pros = screen.getByRole('textbox', {
            name: 'Java Pros',
        })

        const cons = screen.getByRole('textbox', {
            name: 'Java Cons',
        })

        await user.type(pros, 'High performance')
        await user.type(cons, 'More development effort')

        expect(pros).toHaveValue('High performance')
        expect(cons).toHaveValue('More development effort')

        expect(
            screen.getByText('You have unsaved changes.')
        ).toBeInTheDocument()

        await enterRatings(user)

        const response = savedResponse()

        response.evaluations[0].pros = 'High performance'
        response.evaluations[0].cons = 'More development effort'

        saveComparison.mockResolvedValue(response)

        await user.click(saveButton())

        await screen.findByText(
            'Comparison saved successfully!'
        )

        expect(saveComparison).toHaveBeenCalledWith(
            'decision-1',
            expect.objectContaining({
                evaluations: expect.arrayContaining([
                    expect.objectContaining({
                        optionId: 'option-1',
                        pros: 'High performance',
                        cons: 'More development effort',
                    }),
                ]),
            })
        )

        expect(pros).toHaveValue('High performance')
        expect(cons).toHaveValue('More development effort')
    })

    it('requires all ratings before saving rankings', async () => {
        const user = userEvent.setup()

        renderComparison()
        await chooseDecision(user)
        await selectBothOptions(user)

        expect(saveButton()).toBeDisabled()

        await user.selectOptions(
            screen.getByRole('combobox', {
                name: 'Java Cost',
            }),
            '4'
        )

        expect(saveButton()).toBeDisabled()

        expect(
            screen.getByText(/No saved rankings available/)
        ).toBeInTheDocument()

        expect(saveComparison).not.toHaveBeenCalled()
    })

    it('calculates scores and displays saved rankings', async () => {
        const user = userEvent.setup()

        renderComparison()
        await chooseDecision(user)
        await selectBothOptions(user)
        await enterRatings(user)

        const javaCard = screen.getByRole('heading', {
            name: 'Java',
            exact: true,
        }).closest('article')

        expect(
            within(javaCard).getByText('9/10')
        ).toBeInTheDocument()

        expect(
            within(javaCard).getByText('90%')
        ).toBeInTheDocument()

        expect(saveButton()).toBeEnabled()

        await user.click(saveButton())

        await screen.findByText(
            'Comparison saved successfully!'
        )

        expect(saveComparison).toHaveBeenCalledWith(
            'decision-1',
            {
                weights: { Cost: 1, Performance: 1 },
                criteria: ['Cost', 'Performance'],
                evaluations: [
                    {
                        optionId: 'option-1',
                        ratings: {
                            Cost: 4,
                            Performance: 5,
                        },
                        pros: '',
                        cons: '',
                    },
                    {
                        optionId: 'option-2',
                        ratings: {
                            Cost: 5,
                            Performance: 5,
                        },
                        pros: '',
                        cons: '',
                    },
                ],
            }
        )

        const table = screen.getByRole('table')

        expect(
            within(table).getByRole('row', {
                name: /#1 Python/,
            })
        ).toBeInTheDocument()

        expect(
            within(table).getByRole('row', {
                name: /#2 Java/,
            })
        ).toBeInTheDocument()

        expect(
            screen.getByText('Recommended Option')
        ).toBeInTheDocument()
    })

    it('handles equal scores correctly', async () => {
        saveComparison.mockResolvedValue(savedResponse(true))

        const user = userEvent.setup()

        renderComparison()
        await chooseDecision(user)
        await selectBothOptions(user)

        await enterRatings(user, '5', '5', '5', '5')

        await user.click(saveButton())

        await screen.findByText(
            'Comparison saved successfully!'
        )

        const table = screen.getByRole('table')

        expect(
            within(table).getAllByText('#1')
        ).toHaveLength(2)

        expect(
            screen.getByText('Joint Leading Options')
        ).toBeInTheDocument()

        expect(
            screen.getByText('Python, Java')
        ).toBeInTheDocument()
    })

    it('displays an empty state when no decisions exist', async () => {
        getDecisions.mockResolvedValue([])

        renderComparison()

        expect(
            await screen.findByText(
                'No decisions available. Create a decision first.'
            )
        ).toBeInTheDocument()
    })

    it('loads previously saved comparison data', async () => {
        getComparison.mockResolvedValue(savedResponse())

        const user = userEvent.setup()

        renderComparison()
        await chooseDecision(user)

        expect(getComparison).toHaveBeenCalledWith(
            'decision-1'
        )

        expect(
            screen.getByRole('checkbox', {
                name: 'Java',
            })
        ).toBeChecked()

        expect(
            screen.getByRole('combobox', {
                name: 'Java Cost',
            })
        ).toHaveValue('4')

        expect(
            screen.getByRole('table')
        ).toBeInTheDocument()
    })

    it('prevents editing by non-owners', async () => {
        getComparison.mockResolvedValue({
            ...savedResponse(),
            canEdit: false,
        })

        const user = userEvent.setup()

        renderComparison()
        await chooseDecision(user)

        expect(
            screen.getByText(/Read-only comparison/)
        ).toBeInTheDocument()

        expect(
            screen.getByRole('checkbox', {
                name: 'Java',
            })
        ).toBeDisabled()

        expect(
            screen.getByRole('combobox', {
                name: 'Java Cost',
            })
        ).toBeDisabled()

        expect(
            screen.queryByRole('button', {
                name: 'Save Comparison',
            })
        ).not.toBeInTheDocument()
    })

    it('displays an error when comparison loading fails', async () => {
        getComparison.mockRejectedValue(
            new Error('Network error')
        )

        const user = userEvent.setup()

        renderComparison()

        await screen.findByRole('option', {
            name: 'Best Programming Language',
        })

        await user.selectOptions(
            screen.getByRole('combobox', {
                name: 'Choose a decision',
            }),
            'decision-1'
        )

        expect(
            await screen.findByRole('alert')
        ).toHaveTextContent(
            'Unable to load comparison.'
        )
    })

    it('displays an error when saving fails', async () => {
        saveComparison.mockRejectedValue(
            new Error('Network error')
        )

        const user = userEvent.setup()

        renderComparison()
        await chooseDecision(user)
        await selectBothOptions(user)
        await enterRatings(user)

        await user.click(saveButton())

        expect(
            await screen.findByRole('alert')
        ).toHaveTextContent(
            'Unable to save comparison.'
        )

        expect(saveButton()).toBeEnabled()

        expect(
            screen.getByText('You have unsaved changes.')
        ).toBeInTheDocument()
    })
})