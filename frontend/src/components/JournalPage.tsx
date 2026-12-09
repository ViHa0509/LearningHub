import { useLayoutEffect, useRef, useState } from 'react'
import { useJournal } from '../hooks'

const WEEKS = 53
const DAY_MS = 86_400_000
const iso = (ms: number) => new Date(ms).toISOString().slice(0, 10)

/** 0 none, then 1, 2-3, 4-6, 7+. */
const level = (n: number) => (n <= 0 ? 0 : n === 1 ? 1 : n <= 3 ? 2 : n <= 6 ? 3 : 4)
const plural = (n: number) => `${n} ${n === 1 ? 'day' : 'days'}`

/** Today's date in the zone, as YYYY-MM-DD. */
function today(zone: string): string {
  try {
    return new Intl.DateTimeFormat('en-CA', { timeZone: zone }).format(new Date())
  } catch {
    return iso(Date.now())
  }
}

/** The 53 weeks (Monday first) ending in the week of `end`; days after `end` are null. */
function weeks(end: string): (string | null)[][] {
  const endMs = Date.parse(end)
  const monday = endMs - ((new Date(endMs).getUTCDay() + 6) % 7) * DAY_MS
  return Array.from({ length: WEEKS }, (_, w) =>
    Array.from({ length: 7 }, (_, d) => {
      const ms = monday + ((w - (WEEKS - 1)) * 7 + d) * DAY_MS
      return ms > endMs ? null : iso(ms)
    }),
  )
}

/** The learning journal: a year heatmap, the streaks and the items of one day. */
export function JournalPage() {
  const { data } = useJournal()
  const [picked, setPicked] = useState<string | null>(null)
  const scroller = useRef<HTMLDivElement>(null)
  // Start at the newest week (the right end).
  useLayoutEffect(() => {
    if (scroller.current) scroller.current.scrollLeft = scroller.current.scrollWidth
  }, [data])

  if (!data) return <section className="news-page" aria-label="Journal" aria-busy="true" />

  const byDate = new Map(data.days.map((d) => [d.date, d]))
  const selected = picked ?? data.days[0]?.date ?? null
  const day = selected ? byDate.get(selected) : undefined

  return (
    <section className="news-page journal-page" aria-label="Journal">
      <h1>Journal</h1>
      <p className="muted">
        Current streak: {plural(data.current_streak)} · Longest: {plural(data.longest_streak)}
      </p>
      <div className="journal-heatmap" ref={scroller}>
        <div className="journal-grid">
          {weeks(today(data.timezone)).map((week, w) => (
            <div key={w} className="journal-week">
              {week.map((date, d) =>
                date ? (
                  <button
                    key={date}
                    type="button"
                    className={`journal-cell level-${level(byDate.get(date)?.count ?? 0)}`}
                    aria-label={`${date}: ${byDate.get(date)?.count ?? 0} activities`}
                    aria-pressed={date === selected}
                    onClick={() => setPicked(date)}
                  />
                ) : (
                  <span key={d} className="journal-cell journal-blank" />
                ),
              )}
            </div>
          ))}
        </div>
      </div>
      {data.days.length === 0 ? (
        <p className="muted">No learning activity yet. Import a note or write a lesson to start your journal.</p>
      ) : (
        selected && (
          <>
            <h2>{selected}</h2>
            {day ? (
              <ul className="session-list">
                {day.items.map((item) => (
                  <li key={item.href + item.at} className="session-row">
                    <a href={item.href}>{item.title}</a>
                    <span className="muted">{item.kind}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="muted">No activity on this day.</p>
            )}
          </>
        )
      )}
    </section>
  )
}
