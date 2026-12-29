import { getNotifications } from './collaboration'
import api from './api'
import { getDecisions } from './decisionService'
import { getCommunities } from './communityService'
import { getMyBallots } from './votingService'

export const getTotalUsers = async () => {
    const response = await api.get('/users/count')
    return response.data.totalUsers
}

export const getCurrentUserProfile = async () => {
    const response = await api.get('/users/me')
    return response.data
}

export const getDashboardData = async () => {
    const [decisions, communities, notices, myBallots] = await Promise.all([
        getDecisions(),
        getCommunities(),
        getNotifications(),
        getMyBallots(),
    ])

    const polls = decisions.map((decision) => ({
        id: decision.id,
        title: decision.title,
        pollType: decision.pollType || 'SINGLE_CHOICE',
        anonymous: decision.anonymous || false,
        visibility: decision.visibility,
    }))

    const ballots = {}
    const visibleIds = new Set(decisions.map((decision) => decision.id))

    myBallots.forEach((result) => {
        if (visibleIds.has(result.decisionId)) {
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
        unread: notices.filter(n => !n.isRead).length,
        decisions: normalizedDecisions,
        communities,
        polls,
        ballots,
    }
}