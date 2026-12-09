/** Spec: learning-journal - Open the journal, Empty journal, A day with mixed activity. */
import { screen, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { installFakeApi, OWNER, requireLogin } from '../test/fakeApi'
import { renderApp } from '../test/render'

const iso = (back: number) => new Date(Date.now() - back * 86_400_000).toISOString().slice(0, 10)

describe('journal page', () => {
  it('opens from the top bar with the heatmap, streaks and the latest active day', async () => {
    const state = installFakeApi()
    state.journal = {
      timezone: 'UTC',
      current_streak: 2,
      longest_streak: 5,
      days: [
        { date: iso(0), count: 1, items: [{ kind: 'note', title: 'Latest note', href: '#/note/n1', at: '2026-01-01T00:00:00Z' }] },
        { date: iso(3), count: 8, items: [] },
      ],
    }
    const { user } = renderApp()
    const link = await screen.findByRole('link', { name: 'Journal' })
    expect(link).toHaveAttribute('href', '#/journal')
    await user.click(link)
    const page = await screen.findByRole('region', { name: 'Journal' })
    expect(await within(page).findByText('Current streak: 2 days · Longest: 5 days')).toBeInTheDocument()
    expect(within(page).getAllByRole('button')).toHaveLength(within(page).getAllByRole('button', { name: /activit/ }).length)
    expect(within(page).getByRole('button', { name: `${iso(3)}: 8 activities` })).toHaveClass('level-4')
    expect(within(page).getByRole('button', { name: `${iso(0)}: 1 activities` })).toHaveClass('level-1')
    expect(within(page).getByRole('link', { name: 'Latest note' })).toHaveAttribute('href', '#/note/n1')
  })

  it('says so when there is no activity', async () => {
    installFakeApi()
    renderApp('#/journal')
    const page = await screen.findByRole('region', { name: 'Journal' })
    expect(await within(page).findByText('No learning activity yet. Import a note or write a lesson to start your journal.')).toBeInTheDocument()
    expect(within(page).getByText('Current streak: 0 days · Longest: 0 days')).toBeInTheDocument()
    expect(within(page).getByRole('button', { name: `${iso(0)}: 0 activities` })).toHaveClass('level-0')
  })

  it('lists a note and a lesson of the same day, each with its link', async () => {
    const state = installFakeApi()
    state.journal = {
      timezone: 'UTC',
      current_streak: 1,
      longest_streak: 1,
      days: [
        { date: iso(0), count: 1, items: [{ kind: 'note', title: 'Today note', href: '#/note/t', at: '2026-01-01T00:00:00Z' }] },
        {
          date: iso(1),
          count: 2,
          items: [
            { kind: 'lesson', title: 'Edited lesson', href: '#/lesson/d/n', at: '2026-01-01T10:00:00Z' },
            { kind: 'note', title: 'Imported note', href: '#/note/i', at: '2026-01-01T09:00:00Z' },
          ],
        },
      ],
    }
    const { user } = renderApp('#/journal')
    await user.click(await screen.findByRole('button', { name: `${iso(1)}: 2 activities` }))
    const page = screen.getByRole('region', { name: 'Journal' })
    expect(within(page).getByRole('link', { name: 'Edited lesson' })).toHaveAttribute('href', '#/lesson/d/n')
    expect(within(page).getByRole('link', { name: 'Imported note' })).toHaveAttribute('href', '#/note/i')
    expect(within(page).queryByRole('link', { name: 'Today note' })).toBeNull()
  })

  it('has a Journal item in the account menu for the phone bar', async () => {
    requireLogin(installFakeApi(), { signedIn: true, owner: { ...OWNER } })
    const { user } = renderApp()
    await user.click(await screen.findByRole('button', { name: /Account menu/ }))
    expect(await screen.findByRole('menuitem', { name: 'Journal' })).toHaveAttribute('href', '#/journal')
  })
})
