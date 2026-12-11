import api from './api'
import { getDecisions } from './decisionService'
import { getCommunities } from './communityService'
import { getVotingResults } from './votingService'

export const getTotalUsers = async () => {
    const response = await api.get('/users/count')
    return response.data.totalUsers
}

export const getCurrentUserProfile = async () => {
    const response = await api.get('/users/me')
    return response.data
}

export const getDashboardData = async () => {
    const [decisions, communities] = await Promise.all([
        getDecisions(),
        getCommunities(),
    ])

    const votingResults = await Promise.all(
        decisions.map((decision) =>
            getVotingResults(decision.id)
        )
    )

    const polls = decisions.map((decision) => ({
        id: decision.id,
        title: decision.title,
        pollType: decision.pollType || 'SINGLE_CHOICE',
        anonymous: decision.anonymous || false,
        visibility: decision.visibility,
    }))

    const ballots = {}

    votingResults.forEach((result) => {
        if (result.hasVoted) {
            ballots[result.decisionId] = {
                selectedOptionId: result.selectedOptionId,
                selectedOptionIds: result.selectedOptionIds || [],
                ratings: result.selectedRatings || {},
            }
        }
    })

    const normalizedDecisions = decisions.map((decision) => ({
        ...decision,
        optionDetails: decision.options || [],
        options: (decision.options || []).map(
            (option) => option.optionText
        ),
    }))

    return {
        decisions: normalizedDecisions,
        communities,
        polls,
        ballots,
    }
}