import api from './api'

export const castVote = async (decisionId, selection) => {
    const payload =
        typeof selection === 'string'
            ? { decisionId, optionId: selection }
            : { ...selection, decisionId }

    const response = await api.post('/votes', payload)

    return response.data
}

// The signed-in user's own votes across all decisions
export const getMyBallots = async () => {
    const response = await api.get('/votes/mine')

    return response.data
}

export const getVotingResults = async (decisionId) => {
    const response = await api.get(
        `/votes/${decisionId}/results`
    )

    return response.data
}