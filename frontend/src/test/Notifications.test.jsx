import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import api from '../services/api'
import Notifications from '../pages/Notifications'

vi.mock('../services/api', () => ({default:{get:vi.fn(),put:vi.fn()}}))
const note = {id:'123', type:'REPLY', message:'A new reply', relatedEntityId:'board',
  isRead:false, createdAt:'2026-01-01T00:00:00'}
function show(data) {
  api.get.mockResolvedValue({data})
  render(<MemoryRouter><Notifications/></MemoryRouter>)
}
beforeEach(() => vi.resetAllMocks())
describe('Notification inbox', () => {
  it('loads the signed-in inbox and shows its empty state', async () => {
    show([])
    expect(await screen.findByText('No notifications yet.')).toBeInTheDocument()
    expect(api.get).toHaveBeenCalledWith('/notifications')
  })
  it('links replies to the correct thread', async () => {
    show([note])
    expect(await screen.findByText('View discussion')).toHaveAttribute('href','/discussion/board')
  })
  it('saves a read receipt and updates the count', async () => {
    show([note])
    api.put.mockResolvedValue({data:{...note,isRead:true}})
    await userEvent.click(await screen.findByText('Mark as read'))
    expect(api.put).toHaveBeenCalledWith('/notifications/123/read')
    expect(await screen.findByText('Unread only (0)')).toBeInTheDocument()
  })
  it('does not mark a failed update as read', async () => {
    api.put.mockRejectedValue(new Error())
    show([note])
    await userEvent.click(await screen.findByText('Mark as read'))
    expect(await screen.findByRole('alert')).toBeInTheDocument()
    expect(screen.getByText('Unread only (1)')).toBeInTheDocument()
  })
  it('hides read items when filtering', async () => {
    show([{...note,isRead:true}])
    await screen.findByText(note.message)
    await userEvent.click(screen.getByRole('checkbox'))
    expect(screen.getByText('All caught up.')).toBeInTheDocument()
  })
  it('shows load errors separately from empty inboxes', async () => {
    api.get.mockRejectedValueOnce(new Error())
    show([])
    expect(await screen.findByRole('alert')).toBeInTheDocument()
    expect(screen.queryByText('No notifications yet.')).toBeNull()
  })
  it('keeps system messages without stale links', async () => {
    show([{...note,type:'SYSTEM',relatedEntityId:null}])
    await screen.findByText(note.message)
    expect(screen.queryByText('View discussion')).toBeNull()
  })
  it('links invitations to communities', async () => {
    show([{...note,type:'INVITATION'}])
    await waitFor(() => expect(screen.getByText('View communities')).toHaveAttribute('href','/communities'))
  })
})
