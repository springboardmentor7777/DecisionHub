import { cleanup, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import AdminLogs from '../pages/AdminLogs'
import { getNotifications, markRead } from '../services/collaboration'
import { getLogAnalytics, getLogs, purgeLogs } from '../services/adminLogService'

let role
vi.mock('../context/AuthContext', () => ({ useAuth: () => ({ user: { role } }) }))
vi.mock('../services/collaboration', () => ({ getNotifications: vi.fn(), markRead: vi.fn(), messageFor: () => 'Failed' }))
vi.mock('../services/adminLogService', () => ({ getLogs: vi.fn(), getLogAnalytics: vi.fn(), purgeLogs: vi.fn() }))

const entry = { id: 'l1', createdAt: '2026-12-29T10:00:00.000+00:00', severity: 'WARN', module: 'AuthController',
  action: 'login', details: 'POST /api/auth/login returned 401', ipAddress: '127.0.0.1', actor: null }

const notice = { id: 'n1', type: 'REPORT', message: 'A comment was reported', isRead: false, createdAt: '2026-12-29T10:00:00' }

beforeEach(() => {
  vi.clearAllMocks()
  role = 'ADMINISTRATOR'
  getLogs.mockResolvedValue({ items: [entry], total: 45, page: 0, size: 20 })
  getLogAnalytics.mockResolvedValue({ total: 3, bucket: 'day', bySeverity: [{ name: 'INFO', total: 2 }, { name: 'ERROR', total: 1 }],
    traffic: [{ at: '2026-12-28T00:00:00.000+00:00', total: 1 }, { at: '2026-12-29T00:00:00.000+00:00', total: 2 }],
    modules: [{ name: 'VoteController', total: 3 }], actors: [{ name: 'a@example.com', total: 3 }] })
  purgeLogs.mockResolvedValue({ deleted: 7 })
  getNotifications.mockResolvedValue([notice])
  markRead.mockResolvedValue({ ...notice, isRead: true })
})
afterEach(cleanup)

const open = () => render(<MemoryRouter initialEntries={['/admin/logs']}><Routes>
  <Route path="/admin/logs" element={<AdminLogs />} /><Route path="/dashboard" element={<p>Dashboard page</p>} />
</Routes></MemoryRouter>)

it('sends other roles back to the dashboard without loading logs', () => {
  role = 'COMMUNITY_MODERATOR'
  open()
  expect(screen.getByText('Dashboard page')).toBeInTheDocument()
  expect(getLogs).not.toHaveBeenCalled()
})

it('pages through logs and returns to the first page when a filter changes', async () => {
  open()
  expect(await screen.findByText('Not signed in')).toBeInTheDocument()
  expect(screen.queryByText(/Invalid Date/)).not.toBeInTheDocument()
  await userEvent.click(screen.getByRole('button', { name: /Next/ }))
  await waitFor(() => expect(getLogs).toHaveBeenLastCalledWith(expect.objectContaining({ page: 1 })))
  await userEvent.selectOptions(screen.getByLabelText('Severity'), 'ERROR')
  await waitFor(() => expect(getLogs).toHaveBeenLastCalledWith(expect.objectContaining({ page: 0, severity: 'ERROR' })))
})

it('shows analytics from the backend', async () => {
  open()
  await userEvent.click(screen.getByRole('button', { name: 'Analytics' }))
  expect(await screen.findByText('VoteController')).toBeInTheDocument()
  expect(screen.queryByText(/Invalid Date/)).not.toBeInTheDocument()
  expect(screen.getByRole('img', { name: 'Info: 2, Warning: 0, Error: 1' })).toBeInTheDocument()
})

it('purges only after confirmation', async () => {
  open()
  await userEvent.click(await screen.findByRole('button', { name: 'Purge logs' }))
  expect(purgeLogs).not.toHaveBeenCalled()
  await userEvent.click(screen.getByRole('button', { name: 'Delete entries' }))
  expect(purgeLogs).toHaveBeenCalledWith(90)
  expect(await screen.findByText('7 log entries deleted.')).toBeInTheDocument()
})

it('shows notifications on the same page and marks them as read', async () => {
  open()
  const bell = await screen.findByRole('button', { name: 'Notifications, 1 unread' })
  expect(screen.queryByText('A comment was reported')).not.toBeInTheDocument()
  await userEvent.click(bell)
  expect(await screen.findByText('A comment was reported')).toBeInTheDocument()
  getNotifications.mockResolvedValue([{ ...notice, isRead: true }])
  await userEvent.click(screen.getByRole('button', { name: 'Mark as read' }))
  expect(markRead).toHaveBeenCalledWith('n1')
  expect(await screen.findByRole('button', { name: 'Notifications, 0 unread' })).toBeInTheDocument()
  await userEvent.keyboard('{Escape}')
  expect(screen.queryByText('A comment was reported')).not.toBeInTheDocument()
})

it('still shows logs when notifications fail to load', async () => {
  getNotifications.mockRejectedValue(new Error('down'))
  open()
  expect(await screen.findByText('Not signed in')).toBeInTheDocument()
  await userEvent.click(screen.getByRole('button', { name: /^Notifications/ }))
  expect(await screen.findByRole('alert')).toHaveTextContent('Failed')
})
