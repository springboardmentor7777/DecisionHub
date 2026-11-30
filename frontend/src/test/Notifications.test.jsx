import { describe, it, expect } from 'vitest'
import { render, screen, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { useEffect } from 'react'

import {
    DecisionProvider,
    useDecisionContext
} from '../context/DecisionContext'

import Notifications from '../pages/Notifications'

function TestData() {
    const {
        setDecisions,
        setPolls,
        setBallots,
        setCommunities
    } = useDecisionContext()

    useEffect(() => {
        setDecisions([
            {
                id: 'decision-1',
                title: 'Best Programming Language',
                visibility: 'PUBLIC',
                options: ['Java', 'Python']
            }
        ])

        setPolls([
            {
                id: 'poll-1',
                decisionId: 'decision-1',
                title: 'Programming Language Poll',
                type: 'SINGLE',
                mode: 'PUBLIC',
                options: ['Java', 'Python']
            }
        ])

        setBallots({
            'poll-1': {
                selection: ['Python']
            }
        })

        setCommunities([
            {
                id: 'community-1',
                name: 'Data Science Developers',
                category: 'Technology',
                description: 'Learn Data Science',
                joined: true,
                members: 1
            }
        ])
    }, [
        setDecisions,
        setPolls,
        setBallots,
        setCommunities
    ])

    return <Notifications />
}

function renderNotifications(withData = true) {
    return render(
        <MemoryRouter>
            <DecisionProvider>
                {withData
                    ? <TestData />
                    : <Notifications />}
            </DecisionProvider>
        </MemoryRouter>
    )
}

describe('Notifications Component', () => {

    it('displays the notifications page and empty state', () => {
        renderNotifications(false)

        expect(
            screen.getByRole('heading', {
                name: 'Notifications',
                exact: true
            })
        ).toBeInTheDocument()

        expect(
            screen.getByText('No notifications yet')
        ).toBeInTheDocument()

        expect(
            screen.getByText('0 updates')
        ).toBeInTheDocument()
    })

    it('displays decision creation notification', () => {
        renderNotifications()

        expect(
            screen.getByRole('heading', {
                name: 'New Decision Created'
            })
        ).toBeInTheDocument()

        expect(
            screen.getByText(
                'You created a decision: Best Programming Language'
            )
        ).toBeInTheDocument()
    })

    it('displays poll creation notification', () => {
        renderNotifications()

        expect(
            screen.getByRole('heading', {
                name: 'New Poll Created'
            })
        ).toBeInTheDocument()

        expect(
            screen.getByText(
                'You created a poll: Programming Language Poll'
            )
        ).toBeInTheDocument()
    })

    it('displays vote submission notification', () => {
        renderNotifications()

        expect(
            screen.getByRole('heading', {
                name: 'Vote Submitted Successfully'
            })
        ).toBeInTheDocument()

        expect(
            screen.getByText(
                'Your vote was submitted for: Programming Language Poll'
            )
        ).toBeInTheDocument()
    })

    it('displays community creation notification', () => {
        renderNotifications()

        expect(
            screen.getByRole('heading', {
                name: 'Community Created'
            })
        ).toBeInTheDocument()

        expect(
            screen.getByText(
                'You created the community: Data Science Developers'
            )
        ).toBeInTheDocument()
    })

    it('displays community membership notification', () => {
        renderNotifications()

        expect(
            screen.getByRole('heading', {
                name: 'Community Joined'
            })
        ).toBeInTheDocument()

        expect(
            screen.getByText(
                'You joined Data Science Developers'
            )
        ).toBeInTheDocument()
    })

    it('calculates notification statistics correctly', () => {
        renderNotifications()

        const totalCard = screen.getByText(
            'Total Updates'
        ).parentElement

        const decisionCard = screen.getByText(
            'Decision Updates'
        ).parentElement

        const communityCard = screen.getByText(
            'Community Updates'
        ).parentElement

        expect(
            within(totalCard).getByRole('heading')
        ).toHaveTextContent('5')

        expect(
            within(decisionCard).getByRole('heading')
        ).toHaveTextContent('3')

        expect(
            within(communityCard).getByRole('heading')
        ).toHaveTextContent('2')

        expect(
            screen.getByText('5 updates')
        ).toBeInTheDocument()
    })

    it('provides correct notification navigation links', () => {
        renderNotifications()

        expect(
            screen.getByRole('link', {
                name: /New Decision Created/
            })
        ).toHaveAttribute('href', '/decisions')

        expect(
            screen.getByRole('link', {
                name: /New Poll Created/
            })
        ).toHaveAttribute('href', '/voting')

        expect(
            screen.getByRole('link', {
                name: /Vote Submitted Successfully/
            })
        ).toHaveAttribute('href', '/voting')

        expect(
            screen.getByRole('link', {
                name: /Community Created/
            })
        ).toHaveAttribute('href', '/communities')

        expect(
            screen.getByRole('link', {
                name: /Community Joined/
            })
        ).toHaveAttribute('href', '/communities')
    })
})