import { describe, it, expect, vi, afterEach } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { DecisionProvider } from '../context/DecisionContext'
import DecisionBoard from '../pages/DecisionBoard'

function renderBoard() {
    return render(
        <MemoryRouter>
            <DecisionProvider>
                <DecisionBoard />
            </DecisionProvider>
        </MemoryRouter>
    )
}

async function createDecision(user) {
    await user.type(
        screen.getByPlaceholderText('Enter decision title'),
        'Best Programming Language'
    )

    const optionInput = screen.getByPlaceholderText(
        'Enter a decision option'
    )

    await user.type(optionInput, 'Java')
    await user.click(screen.getByRole('button', { name: 'Add', exact: true }))

    await user.type(optionInput, 'Python')
    await user.click(screen.getByRole('button', { name: 'Add', exact: true }))

    await user.click(
        screen.getByRole('button', { name: 'Create Decision' })
    )
}

afterEach(() => {
    vi.restoreAllMocks()
})

describe('Decision Board Component', () => {

    it('displays the Decision Board page', () => {
        renderBoard()

        expect(
            screen.getByRole('heading', { name: 'Decision Board' })
        ).toBeInTheDocument()

        expect(
            screen.getByText('No decisions created yet.')
        ).toBeInTheDocument()
    })

    it('creates a decision with multiple options', async () => {
        const user = userEvent.setup()
        renderBoard()

        await createDecision(user)

        expect(
            screen.getByRole('heading', {
                name: 'Best Programming Language'
            })
        ).toBeInTheDocument()

        expect(screen.getByText('Java')).toBeInTheDocument()
        expect(screen.getByText('Python')).toBeInTheDocument()
    })

    it('edits an existing decision', async () => {
        vi.spyOn(window, 'scrollTo').mockImplementation(() => {})

        const user = userEvent.setup()
        renderBoard()

        await createDecision(user)

        await user.click(
            screen.getByRole('button', { name: 'Edit', exact: true })
        )

        const titleInput = screen.getByPlaceholderText(
            'Enter decision title'
        )

        await user.clear(titleInput)
        await user.type(titleInput, 'Best Career Option')

        await user.click(
            screen.getByRole('button', { name: 'Update Decision' })
        )

        expect(
            screen.getByRole('heading', { name: 'Best Career Option' })
        ).toBeInTheDocument()

        expect(
            screen.queryByRole('heading', {
                name: 'Best Programming Language'
            })
        ).not.toBeInTheDocument()
    })

    it('deletes an existing decision', async () => {
        const user = userEvent.setup()
        renderBoard()

        await createDecision(user)

        await user.click(
            screen.getByRole('button', { name: 'Delete', exact: true })
        )

        expect(
            screen.getByText('No decisions created yet.')
        ).toBeInTheDocument()
    })

    it('prevents creating a decision without required details', async () => {
        const alertMock = vi.spyOn(window, 'alert')
            .mockImplementation(() => {})

        const user = userEvent.setup()
        renderBoard()

        await user.click(
            screen.getByRole('button', { name: 'Create Decision' })
        )

        expect(alertMock).toHaveBeenCalledWith(
            'Enter a decision title and at least two options.'
        )

        expect(
            screen.getByText('No decisions created yet.')
        ).toBeInTheDocument()
    })

    it('creates a private decision', async () => {
        const user = userEvent.setup()
        renderBoard()

        await user.selectOptions(
            screen.getByRole('combobox'),
            'PRIVATE'
        )

        await createDecision(user)

        expect(
            screen.getByText('PRIVATE', { exact: true })
        ).toBeInTheDocument()
    })
})