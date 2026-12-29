import api from './api'

export const getLogs = async (params) => (await api.get('/admin/logs', { params })).data
export const getLogAnalytics = async (params) => (await api.get('/admin/logs/analytics', { params })).data
export const purgeLogs = async (olderThanDays) =>
  (await api.delete('/admin/logs', { params: { olderThanDays } })).data
