import { cleanup, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import App from '../App'
import { getNotifications, markRead } from '../services/collaboration'

vi.mock('../services/collaboration', async original => ({ ...await original(), getNotifications: vi.fn(), markRead: vi.fn() }))
vi.mock('../services/dashboardService', () => ({
  getDashboardData: vi.fn().mockResolvedValue({ unread: 1, decisions: [], communities: [], polls: [], ballots: [] }),
  getTotalUsers: vi.fn().mockResolvedValue(3),
  getCurrentUserProfile: vi.fn().mockResolvedValue({}),
}))
vi.mock('../pages/Communities', () => ({ default: () => <h1>Communities Page</h1> }))

const notice = { id: 'n1', type: 'SYSTEM', message: 'Your poll closed', isRead: false, createdAt: '2026-12-29T10:00:00' }

beforeEach(() => {
  vi.clearAllMocks()
  getNotifications.mockResolvedValue([notice])
  markRead.mockResolvedValue({ ...notice, isRead: true })
})
afterEach(() => { cleanup(); sessionStorage.clear() })

function open(role, path) {
  const part = value => btoa(JSON.stringify(value))
  const token = `${part({ alg: 'HS256' })}.${part({ sub: 'a@example.com', exp: Math.floor(Date.now() / 1000) + 900 })}.x`
  sessionStorage.setItem('decisionhub_auth', JSON.stringify({ token, user: { email: 'a@example.com', role } }))
  window.history.pushState({}, '', path)
  render(<App />)
}

describe.each(['USER', 'COMMUNITY_MODERATOR', 'ADMINISTRATOR'])('notifications for %s', role => {
  it('open on the dashboard without leaving it, from the sidebar and the header', async () => {
    open(role, '/dashboard')
    const sidebar = await screen.findByRole('navigation', { name: 'Sidebar navigation' })
    await userEvent.click(within(sidebar).getByRole('button', { name: /Notifications/ }))
    let panel = await screen.findByRole('dialog', { name: 'Notifications' })
    expect(window.location.pathname).toBe('/dashboard')
    await userEvent.click(await within(panel).findByRole('button', { name: 'Mark as read' }))
    expect(markRead).toHaveBeenCalledWith('n1')
    expect(await within(panel).findByText('0 unread')).toBeInTheDocument()
    await userEvent.keyboard('{Escape}')
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()

    await userEvent.click(within(screen.getByRole('banner')).getByRole('link', { name: /Notifications/ }))
    panel = await screen.findByRole('dialog', { name: 'Notifications' })
    expect(window.location.pathname).toBe('/dashboard')
    await userEvent.click(within(panel).getByRole('button', { name: 'Close notifications' }))
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('open from the bell on other pages', async () => {
    open(role, '/communities')
    await userEvent.click(await screen.findByRole('button', { name: 'Notifications, 1 unread' }))
    expect(await screen.findByText('Your poll closed')).toBeInTheDocument()
    expect(window.location.pathname).toBe('/communities')
    expect(screen.getByText('Communities Page')).toBeInTheDocument()
  })
})
