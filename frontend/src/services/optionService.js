
import api from './api'

// Get all options for a decision
export const getOptions = async (decisionId) => {
    const response = await api.get(
        `/options/decision/${decisionId}`
    )
    return response.data
}

// Get individual option
export const getOption = async (id) => {
    const response = await api.get(`/options/${id}`)
    return response.data
}

// Create option
export const createOption = async (
    decisionId,
    optionText
) => {
    const response = await api.post('/options', {
        decisionId,
        optionText,
    })

    return response.data
}

// Update option
export const updateOption = async (id, optionText) => {
    const response = await api.put(`/options/${id}`, {
        optionText,
    })

    return response.data
}

// Delete option
export const deleteOption = async (id) => {
    const response = await api.delete(`/options/${id}`)
    return response.data
}
