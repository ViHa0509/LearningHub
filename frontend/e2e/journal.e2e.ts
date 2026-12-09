/**
 * Spec checks for the change learning-journal (specs/learning-journal): open the Journal from the
 * top bar, a day with an imported note links to it, the empty journal of a fresh member.
 *
 * Not covered end to end (backend pytest covers them): archived notes, another user's activity,
 * the time zone day boundary and the streak rules (the server stamps the real time, so past days
 * cannot be arranged). The phone scenario is in responsive.e2e.ts.
 */
import { expect, test, type Page } from '@playwright/test'
import { OWNER_STATE } from '../playwright.config.ts'
import { randomUUID } from 'node:crypto'

const MEMBER_SECRET = `${randomUUID()}-Aa1`

const H = { 'X-LearningHub': '1' }
const SIGNED_OUT = { cookies: [], origins: [] }
const STAMP = Date.now().toString(36)
const TITLE = `Journal e2e note ${STAMP}`
const EMAIL = `journal-${STAMP}@example.test`
let noteId = ''

async function shotBoth(page: Page, name: string) {
  for (const scheme of ['light', 'dark'] as const) {
    await page.emulateMedia({ colorScheme: scheme })
    await page.screenshot({ path: `e2e-results/screens/${name}${scheme === 'dark' ? '-dark' : ''}.png`, fullPage: true })
  }
  await page.emulateMedia({ colorScheme: 'light' })
}

test.afterAll(async ({ playwright }) => {
  const admin = await playwright.request.newContext({ baseURL: 'http://127.0.0.1:5174', storageState: OWNER_STATE })
  if (noteId) await admin.delete(`/api/notes/${noteId}`, { headers: H })
  const users = (await (await admin.get('/api/admin/users')).json()) as Array<{ id: string; email: string }>
  const u = users.find((x) => x.email === EMAIL)
  if (u) await admin.delete(`/api/admin/users/${u.id}`, { headers: H, data: { confirm_email: EMAIL } })
  await admin.dispose()
})

test('Journal page > Open the journal: the top bar link opens #/journal with heatmap, streaks and the latest day; its note link opens the note', async ({
  page,
  request,
}) => {
  const html = `<!doctype html><html><head><title>${TITLE}</title></head><body><h1>${TITLE}</h1><p>Journal body.</p></body></html>`
  const res = await request.post('/api/notes/import', {
    headers: H,
    multipart: { files: { name: `journal-${STAMP}.html`, mimeType: 'text/html', buffer: Buffer.from(html) } },
  })
  expect(res.ok(), await res.text()).toBeTruthy()
  const notes = (await (await request.get('/api/notes')).json()) as { id: string; title: string }[]
  noteId = notes.find((n) => n.title === TITLE)!.id
  expect(noteId).toBeTruthy()

  await page.goto('/')
  await page.getByRole('banner').getByRole('link', { name: 'Journal' }).click()
  await expect(page).toHaveURL(/#\/journal$/)
  const main = page.getByRole('region', { name: 'Journal' })
  await expect(main.getByRole('heading', { name: 'Journal', level: 1 })).toBeVisible()
  await expect(main.getByText(/Current streak: \d+ days? · Longest: \d+ days?/)).toBeVisible()
  expect(await main.getByRole('button', { name: /^\d{4}-\d{2}-\d{2}: \d+ activit/ }).count()).toBeGreaterThanOrEqual(365)

  const row = main.getByRole('link', { name: new RegExp(TITLE) })
  await expect(row).toBeVisible()
  await shotBoth(page, 'journal')

  await row.click()
  await expect(page).toHaveURL(new RegExp(`#/note/${noteId}`))
  await expect(page.getByText(TITLE).first()).toBeVisible()
})

test('Journal page > Empty journal: a fresh member sees no activity, both streaks 0 and the empty message', async ({ browser }) => {
  const context = await browser.newContext({ baseURL: 'http://127.0.0.1:5174', storageState: SIGNED_OUT })
  try {
    const signup = await context.request.post('/api/auth/signup', {
      headers: H,
      data: { email: EMAIL, password: MEMBER_SECRET, display_name: 'Journal Member' },
    })
    expect(signup.status(), await signup.text()).toBe(201)
    // A zone set, so the "Your time zone" dialog does not cover the page.
    const tz = await context.request.put('/api/auth/timezone', { headers: H, data: { timezone: 'UTC' } })
    expect(tz.ok(), await tz.text()).toBeTruthy()
    const page = await context.newPage()
    await page.goto('/#/journal')
    const main = page.getByRole('region', { name: 'Journal' })
    await expect(main.getByText('Current streak: 0 days · Longest: 0 days')).toBeVisible()
    await expect(main.getByText('No learning activity yet. Import a note or write a lesson to start your journal.')).toBeVisible()
    await expect(main.getByRole('button', { name: /: [1-9]\d* activit/ })).toHaveCount(0)
    await shotBoth(page, 'journal-empty')
  } finally {
    await context.close()
  }
})
