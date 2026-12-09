import { useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { api, queryKeys, type ReviewTopic } from '../api'
import { useReview } from '../hooks'
import { useTime } from '../lib/time'

const days = (n: number) => `${n} ${n === 1 ? 'day' : 'days'}`

interface Props {
  /** Set only when an agent is available: asks it to quiz the user on a topic. */
  onQuiz?: (title: string, nodeId: string) => void
}

/** Spaced review: the topics due now (mark Remembered or Forgot) and the upcoming ones. */
export function ReviewPage({ onQuiz }: Props) {
  const { data } = useReview()
  const client = useQueryClient()
  const time = useTime()
  const [marked, setMarked] = useState<{ node_id: string; title: string; days: number }[]>([])
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  if (!data) return <section className="news-page review-page" aria-label="Review" aria-busy="true" />

  const mark = async (topic: ReviewTopic, result: 'remembered' | 'forgot') => {
    setBusy(true)
    setError(null)
    try {
      const next = await api.markReview(topic.node_id, result)
      const ms = new Date(next.due_at).getTime() - Date.now()
      setMarked((m) => [...m, { node_id: topic.node_id, title: topic.title, days: Math.max(1, Math.round(ms / 86_400_000)) }])
      await client.invalidateQueries({ queryKey: queryKeys.review })
    } catch {
      setError('Could not save the review. Try again.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <section className="news-page review-page" aria-label="Review">
      <h1>Review</h1>
      {error && <p className="error" role="alert">{error}</p>}
      {marked.length > 0 && (
        <p className="muted" role="status">
          {marked.map((m) => `${m.title}: Next review in ${days(m.days)}`).join(' · ')}
        </p>
      )}
      <h2>Due now ({data.due.length})</h2>
      {data.due.length === 0 ? (
        <p className="muted">Nothing to review today.</p>
      ) : (
        <ul className="session-list">
          {data.due.map((t) => (
            <li key={t.node_id} className="session-row">
              <div>
                <strong>{t.title}</strong> <span className="muted">{t.domain_title}</span>
                <div className="muted small">
                  {t.last_reviewed_at ? `Last reviewed ${time.date(t.last_reviewed_at)}` : 'Never reviewed'}
                </div>
              </div>
              <div className="review-actions">
                <a className="button-link" href={`#/lesson/${t.node_id}`}>Open lesson</a>
                {onQuiz && (
                  <button type="button" onClick={() => onQuiz(t.title, t.node_id)}>Quiz me</button>
                )}
                <button type="button" disabled={busy} onClick={() => void mark(t, 'remembered')}>Remembered</button>
                <button type="button" disabled={busy} onClick={() => void mark(t, 'forgot')}>Forgot</button>
              </div>
            </li>
          ))}
        </ul>
      )}
      <h2>Upcoming</h2>
      {data.upcoming.length === 0 ? (
        <p className="muted">No upcoming reviews.</p>
      ) : (
        <ul className="session-list">
          {data.upcoming.map((t) => (
            <li key={t.node_id} className="session-row">
              <a href={`#/lesson/${t.node_id}`}>{t.title}</a>
              <span className="muted">{time.date(t.due_at)}</span>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
