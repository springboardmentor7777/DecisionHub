import { beforeEach, expect, it, vi } from 'vitest'
import api from '../services/api'
import { getDashboardData } from '../services/dashboardService'

vi.mock('../services/api', () => ({ default: { get: vi.fn() } }))

const replies = {
    '/decisions': [
        { id: 'd1', title: 'One', visibility: 'PUBLIC', options: [{ id: 'o1', optionText: 'A' }] },
        { id: 'd2', title: 'Two', visibility: 'PUBLIC', options: [] },
    ],
    '/communities': [],
    '/notifications': [{ id: 'n1', isRead: false }, { id: 'n2', isRead: true }],
    '/votes/mine': [
        { decisionId: 'd1', selectedOptionId: 'o1', selectedOptionIds: ['o1'], selectedRatings: {} },
        { decisionId: 'no-longer-visible', selectedOptionId: 'x', selectedOptionIds: ['x'], selectedRatings: {} },
    ],
}

beforeEach(() => {
    api.get.mockReset()
    api.get.mockImplementation(async (url) => ({ data: replies[url] }))
})

it('loads the dashboard in four requests and keeps only votes on visible decisions', async () => {
    const data = await getDashboardData()

    expect(api.get).toHaveBeenCalledTimes(4)
    expect(data.unread).toBe(1)
    expect(data.decisions[0].options).toEqual(['A'])
    expect(data.ballots).toEqual({
        d1: { selectedOptionId: 'o1', selectedOptionIds: ['o1'], ratings: {} },
    })
})
