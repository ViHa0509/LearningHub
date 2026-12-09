/** Spec: review-queue - A new note makes a topic, Remembered, Quiz me, Badge, Nothing due. */
import { screen, waitFor, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import type { ReviewTopic } from '../api'
import { installFakeApi } from '../test/fakeApi'
import { renderApp, renderAppReady } from '../test/render'

const topic = (over: Partial<ReviewTopic> = {}): ReviewTopic => ({
  node_id: 'backend/http',
  title: 'HTTP',
  domain_title: 'Backend',
  due_at: '2026-01-01T00:00:00Z',
  step: 0,
  last_reviewed_at: null,
  note_count: 1,
  has_lesson: false,
  ...over,
})

describe('review page', () => {
  it('lists a never-reviewed topic as due with its lesson link', async () => {
    installFakeApi().review = { due: [topic()], upcoming: [] }
    renderApp('#/review')
    const page = await screen.findByRole('region', { name: 'Review' })
    expect(await within(page).findByText('Due now (1)')).toBeInTheDocument()
    expect(within(page).getByText('Never reviewed')).toBeInTheDocument()
    expect(within(page).getByRole('link', { name: 'Open lesson' })).toHaveAttribute('href', '#/lesson/backend/http')
  })

  it('Remembered moves the topic out and says when it is next due', async () => {
    const state = installFakeApi()
    state.review = { due: [topic({ step: 0, last_reviewed_at: '2025-12-31T00:00:00Z' })], upcoming: [] }
    const { user } = renderApp('#/review')
    await user.click(await screen.findByRole('button', { name: 'Remembered' }))
    expect(await screen.findByText(/HTTP: Next review in 3 days/)).toBeInTheDocument()
    expect(screen.getByText('Due now (0)')).toBeInTheDocument()
    expect(screen.getByText('Nothing to review today.')).toBeInTheDocument()
    const call = state.calls.find((c) => c.method === 'POST' && c.url === '/api/review/backend/http')
    expect(call?.body).toEqual({ result: 'remembered' })
  })

  it('says 1 day after Forgot', async () => {
    installFakeApi().review = { due: [topic({ step: 3 })], upcoming: [] }
    const { user } = renderApp('#/review')
    await user.click(await screen.findByRole('button', { name: 'Forgot' }))
    expect(await screen.findByText(/Next review in 1 day$/)).toBeInTheDocument()
  })

  it('Quiz me opens the agent with a question naming the topic, and is absent without an agent', async () => {
    const state = installFakeApi()
    state.review = { due: [topic()], upcoming: [] }
    state.providers = [
      { id: 'p1', name: 'Test', type: 'openai', model: 'm', base_url: null, key_hint: '...1234', is_active: true } as never,
    ]
    let asked = ''
    state.chat = (body) => {
      asked = body.messages[body.messages.length - 1].content
      return { reply: 'Q1?' }
    }
    const { user } = await renderAppReady('#/review')
    await user.click(await screen.findByRole('button', { name: 'Quiz me' }))
    expect(await screen.findByText('Q1?')).toBeInTheDocument()
    expect(asked).toContain('backend/http')
  })

  it('has no Quiz me without an agent', async () => {
    installFakeApi().review = { due: [topic()], upcoming: [] }
    await renderAppReady('#/review')
    await screen.findByRole('button', { name: 'Remembered' })
    expect(screen.queryByRole('button', { name: 'Quiz me' })).not.toBeInTheDocument()
  })

  it('lists upcoming topics', async () => {
    installFakeApi().review = { due: [], upcoming: [topic({ node_id: 'frontend/css', title: 'CSS', due_at: '2099-01-01T00:00:00Z' })] }
    renderApp('#/review')
    expect(await screen.findByRole('link', { name: 'CSS' })).toHaveAttribute('href', '#/lesson/frontend/css')
  })

  it('shows the due count on the Review link, in the top bar of any page', async () => {
    installFakeApi().review = { due: [topic(), topic({ node_id: 'backend/caching', title: 'Caching' })], upcoming: [] }
    await renderAppReady('#/')
    const link = await screen.findByRole('link', { name: 'Review, 2 due' })
    expect(link).toHaveAttribute('href', '#/review')
    expect(link).toHaveTextContent('2')
  })

  it('shows no number and says so when nothing is due', async () => {
    installFakeApi()
    await renderAppReady('#/review')
    expect(await screen.findByText('Nothing to review today.')).toBeInTheDocument()
    const link = screen.getByRole('link', { name: 'Review' })
    expect(link).toHaveTextContent(/^Review$/)
  })

  it('refreshes the badge after a mark', async () => {
    installFakeApi().review = { due: [topic()], upcoming: [] }
    const { user } = await renderAppReady('#/review')
    await screen.findByRole('link', { name: 'Review, 1 due' })
    await user.click(await screen.findByRole('button', { name: 'Remembered' }))
    await waitFor(() => expect(screen.getByRole('link', { name: 'Review' })).toBeInTheDocument())
  })
})
