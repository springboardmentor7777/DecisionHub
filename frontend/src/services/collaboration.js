import api from './api'

export const getNotifications = async () => (await api.get('/notifications')).data
export const markRead = async id => (await api.put(`/notifications/${id}/read`)).data
export const loadThread = async id => {
  const [entries, analytics] = await Promise.all([
    api.get(`/comments/decision/${id}`),
    api.get(`/analytics/decisions/${id}`),
  ])
  return { entries: entries.data, analytics: analytics.data }
}

export const reportsUrl = '/moderation/reports'
export const messageFor = err => err.response?.data?.message || 'Could not connect. Please try again.'
