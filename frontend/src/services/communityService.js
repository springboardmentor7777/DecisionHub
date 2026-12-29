import api from './api'

export const getCommunities = async () => {
    const response = await api.get('/communities')
    return response.data
}

export const createCommunity = async (data) => {
    const response = await api.post('/communities', data)
    return response.data
}

export const joinCommunity = async (id) => {
    const response = await api.post(`/communities/${id}/join`)
    return response.data
}

export const leaveCommunity = async (id) => {
    const response = await api.delete(`/communities/${id}/leave`)
    return response.data
}

export const deleteCommunity = async (id) => {
    await api.delete(`/communities/${id}`)
}
export const inviteMember = (id, email) => api.post(`/communities/${id}/invitations`, { email })
