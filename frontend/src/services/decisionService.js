import api from './api'

export const getDecisions = async () => {
    const response = await api.get('/decisions')
    return response.data
}

export const getDecision = async (id) => {
    const response = await api.get(`/decisions/${id}`)
    return response.data
}

export const createDecision = async (data) => {
    const response = await api.post('/decisions', data)
    return response.data
}

export const updateDecision = async (id, data) => {
    const response = await api.put(`/decisions/${id}`, data)
    return response.data
}

export const deleteDecision = async (id) => {
    const response = await api.delete(`/decisions/${id}`)
    return response.data
}