/**
 * Spec checks for the change review-queue (specs/review-queue, specs/learning-journal delta).
 *
 * The backend has no clock hook, so the past is arranged with test-only database access (as in
 * news-reader.e2e.ts): the created_at of a note is moved 2 days back (a topic due now, "never
 * reviewed") and node_reviews rows are inserted for topics "reviewed before" (step 0 and 3; step indexes 1, 3, 7, 21, 60).
 * One fresh member (own browser context, zone UTC, the fake LLM as its assistant) owns all data,
 * so counts are exact; the tests run in order and share it.
 *
 * Not e2e-testable: "Backup and restore" of node_reviews (backend pytest, test_data_sync) and the
 * interval table itself (next_review unit test).
 */
import { execFileSync } from 'node:child_process'
import { expect as baseExpect, test, type APIRequestContext, type BrowserContext, type Page } from '@playwright/test'
import { E2E_ENV, OWNER_STATE, venvBin } from '../playwright.config.ts'
import { randomUUID } from 'node:crypto'

const MEMBER_SECRET = `${randomUUID()}-Aa1`

test.describe.configure({ mode: 'serial', timeout: 120_000 })
const expect = baseExpect.configure({ timeout: 20_000 })

const APP = 'http://127.0.0.1:5174'
const FAKE = 'http://127.0.0.1:8002/v1'
const H = { 'X-LearningHub': '1' }
const STAMP = Date.now().toString(36)
const EMAIL = `review-${STAMP}@example.test`

let context: BrowserContext
let page: Page
let api: APIRequestContext

/** Test-only database access: run one statement; :email is the member's address. */
function sql(statement: string, params: Record<string, string> = {}) {
  const code = [
    'import os, json, sqlalchemy as sa',
    "e = sa.create_engine(os.environ['LH_DATABASE_URL'])",
    'with e.begin() as c:',
    `    c.execute(sa.text(${JSON.stringify(statement)}), json.loads(os.environ['QC_PARAMS']))`,
  ].join(String.fromCharCode(10))
  execFileSync(venvBin('python'), ['-c', code], {
    env: { ...process.env, ...E2E_ENV, QC_PARAMS: JSON.stringify({ email: EMAIL, ...params }) },
    stdio: 'pipe',
  })
}

async function shotBoth(p: Page, name: string) {
  for (const scheme of ['light', 'dark'] as const) {
    await p.emulateMedia({ colorScheme: scheme })
    await p.screenshot({ path: `e2e-results/screens/${name}${scheme === 'dark' ? '-dark' : ''}.png`, fullPage: true })
  }
  await p.emulateMedia({ colorScheme: 'light' })
}

async function noteOn(title: string, node: string): Promise<string> {
  const html = `<!doctype html><html><head><title>${title}</title></head><body><h1>${title}</h1><p>Review body.</p></body></html>`
  const res = await api.post('/api/notes/import', {
    headers: H,
    multipart: { files: { name: `${title.replace(/\W+/g, '-')}.html`, mimeType: 'text/html', buffer: Buffer.from(html) } },
  })
  expect(res.ok(), await res.text()).toBeTruthy()
  const notes = (await (await api.get('/api/notes')).json()) as { id: string; title: string }[]
  const id = notes.find((n) => n.title === title)!.id
  const link = await api.patch(`/api/notes/${id}`, { headers: H, data: { node_id: node } })
  expect(link.ok(), await link.text()).toBeTruthy()
  return id
}

const dueIds = ['backend/http', 'backend/dns', 'backend/python', 'backend/rest']
const reviewOf = async () =>
  (await (await api.get('/api/review')).json()) as { due: { node_id: string; step: number }[]; upcoming: { node_id: string; due_at: string; step: number }[] }

test.beforeAll(async ({ browser }) => {
  context = await browser.newContext({ baseURL: APP, storageState: { cookies: [], origins: [] } })
  api = context.request
  const signup = await api.post('/api/auth/signup', {
    headers: H,
    data: { email: EMAIL, password: MEMBER_SECRET, display_name: 'Review Member' },
  })
  expect(signup.status(), await signup.text()).toBe(201)
  expect((await api.put('/api/auth/timezone', { headers: H, data: { timezone: 'UTC' } })).ok()).toBeTruthy()
  const prov = await api.post('/api/ai-providers', {
    headers: H,
    data: { name: `Review ${STAMP}`, provider_type: 'local', model_name: 'fake-ok', base_url: FAKE, config: {} },
  })
  expect(prov.status(), await prov.text()).toBe(201)
  const put = await api.put('/api/agents/assistant/provider', {
    headers: H,
    data: { primary_provider_id: (await prov.json()).id, fallback_provider_id: null },
  })
  expect(put.status(), await put.text()).toBe(200)

  const ids: string[] = []
  for (const node of [...dueIds, 'frontend/css']) ids.push(await noteOn(`Review note ${node.replace('/', ' ')} ${STAMP}`, node))
  // Learned 2 days ago, so due now; the frontend/css note stays new (due tomorrow).
  sql("UPDATE notes SET created_at = now() - interval '2 days' WHERE user_id = (SELECT id FROM users WHERE email = :email) AND node_id <> 'frontend/css'")
  // backend/python was reviewed before at step 1, backend/rest at step 3; both are due now.
  for (const [node, step] of [['backend/python', '0'], ['backend/rest', '3']]) {
    sql(
      "INSERT INTO node_reviews (user_id, node_id, step, due_at, last_reviewed_at) SELECT id, :node, :step, now() - interval '1 hour', now() - interval '3 days' FROM users WHERE email = :email",
      { node, step },
    )
  }
  page = await context.newPage()
})

test.afterAll(async ({ playwright }) => {
  await context?.close()
  const admin = await playwright.request.newContext({ baseURL: APP, storageState: OWNER_STATE })
  const users = (await (await admin.get('/api/admin/users')).json()) as Array<{ id: string; email: string }>
  const u = users.find((x) => x.email === EMAIL)
  if (u) await admin.delete(`/api/admin/users/${u.id}`, { headers: H, data: { confirm_email: EMAIL } })
  await admin.dispose()
})

test('Review topics > A new note makes a topic, Not yet due, and Due count in the top bar > Badge', async () => {
  await page.goto('/')
  const link = page.getByRole('banner').getByRole('link', { name: 'Review, 4 due' })
  await expect(link).toBeVisible()
  await expect(link).toContainText('4')
  await link.click()
  await expect(page).toHaveURL(/#\/review$/)
  const main = page.getByRole('region', { name: 'Review' })
  await expect(main.getByRole('heading', { name: 'Due now (4)' })).toBeVisible()
  const http = main.getByRole('listitem').filter({ hasText: 'HTTP and HTTPS' })
  await expect(http).toContainText('Never reviewed')
  await expect(main.getByRole('listitem').filter({ hasText: 'Last reviewed' })).toHaveCount(2)
  // The note linked today is not due; it is under Upcoming.
  await expect(main.getByRole('heading', { name: 'Due now (4)' })).toBeVisible()
  const upcoming = main.getByRole('list').last()
  await expect(upcoming.getByRole('link', { name: 'CSS', exact: false })).toBeVisible()
  expect((await reviewOf()).due.map((t) => t.node_id).sort()).toEqual([...dueIds].sort())
  await shotBoth(page, 'review')
})

test('Mark a review > Remembered: a topic at interval 1 day is due again in 3 days', async () => {
  await page.goto('/#/review')
  const main = page.getByRole('region', { name: 'Review' })
  const row = main.getByRole('listitem').filter({ hasText: 'Last reviewed' }).filter({ has: page.getByRole('link', { name: 'Open lesson' }) }).first()
  const rows = (await reviewOf()).due
  expect(rows.find((t) => t.node_id === 'backend/python')!.step).toBe(0)
  const python = main.locator('li.session-row').filter({ has: page.locator('a[href="#/lesson/backend/python"]') }).first()
  await expect(row).toBeVisible()
  await python.getByRole('button', { name: 'Remembered' }).click()
  await expect(main.getByRole('status')).toContainText('Next review in 3 days')
  await expect(main.getByRole('heading', { name: 'Due now (3)' })).toBeVisible()
  await expect(page.getByRole('banner').getByRole('link', { name: 'Review, 3 due' })).toBeVisible()
  const t = (await reviewOf()).upcoming.find((u) => u.node_id === 'backend/python')!
  expect(t.step).toBe(1)
  expect(Math.round((new Date(t.due_at).getTime() - Date.now()) / 86_400_000)).toBe(3)
  await shotBoth(page, 'review-remembered')
})

test('Mark a review > Forgot: a topic at the 21-day interval is due again in 1 day', async () => {
  await page.goto('/#/review')
  const main = page.getByRole('region', { name: 'Review' })
  expect((await reviewOf()).due.find((t) => t.node_id === 'backend/rest')!.step).toBe(3)
  await main.locator('li.session-row').filter({ has: page.locator('a[href="#/lesson/backend/rest"]') }).getByRole('button', { name: 'Forgot' }).click()
  await expect(main.getByRole('status')).toContainText('Next review in 1 day')
  await expect(main.getByRole('heading', { name: 'Due now (2)' })).toBeVisible()
  const t = (await reviewOf()).upcoming.find((u) => u.node_id === 'backend/rest')!
  expect(t.step).toBe(0)
  expect(Math.round((new Date(t.due_at).getTime() - Date.now()) / 86_400_000)).toBe(1)
})

test('Mark a review > Not the user\'s topic: 404 and nothing stored; another result is 422', async () => {
  const none = await api.post('/api/review/backend/redis', { headers: H, data: { result: 'remembered' } })
  expect(none.status()).toBe(404)
  const bad = await api.post('/api/review/backend/http', { headers: H, data: { result: 'maybe' } })
  expect(bad.status()).toBe(422)
  expect((await reviewOf()).due.map((t) => t.node_id)).toContain('backend/http')
  const noHeader = await api.post('/api/review/backend/http', { data: { result: 'remembered' } })
  expect(noHeader.ok()).toBeFalsy()
})

test('Quiz me > the agent panel opens and a question naming the topic is sent', async () => {
  await page.goto('/#/review')
  const main = page.getByRole('region', { name: 'Review' })
  await main.locator('li.session-row').filter({ has: page.locator('a[href="#/lesson/backend/http"]') }).getByRole('button', { name: 'Quiz me' }).click()
  const agent = page.getByRole('complementary', { name: 'Agent' })
  const log = agent.getByRole('log', { name: 'Conversation' })
  const question = /Quiz me on HTTP and HTTPS \(backend\/http\)/
  await expect(log).toContainText(question)
  await expect(log).toContainText('Here is your quiz.')
  await shotBoth(page, 'review-quiz')
})

test('Due count in the top bar > Nothing due: no number, "Nothing to review today."; and Reviews in the journal', async () => {
  for (const node of ['backend/http', 'backend/dns']) {
    const r = await api.post(`/api/review/${node}`, { headers: H, data: { result: 'remembered' } })
    expect(r.status(), await r.text()).toBe(200)
  }
  // The marks above went through the API, so load the app afresh.
  await page.goto('/#/review')
  await page.reload()
  const main = page.getByRole('region', { name: 'Review' })
  await expect(main.getByText('Nothing to review today.')).toBeVisible()
  await expect(main.getByRole('heading', { name: 'Due now (0)' })).toBeVisible()
  const link = page.getByRole('banner').getByRole('link', { name: 'Review', exact: true })
  await expect(link).toBeVisible()
  await expect(link).not.toContainText(/\d/)
  await shotBoth(page, 'review-empty')

  // A review shows in the journal: today's items include "Reviewed <title>".
  await page.goto('/#/journal')
  const journal = page.getByRole('region', { name: 'Journal' })
  await expect(journal.getByRole('link', { name: /^Reviewed HTTP and HTTPS$/ })).toBeVisible()
  await expect(journal.getByRole('link', { name: /^Reviewed HTTP and HTTPS$/ })).toHaveAttribute('href', '#/lesson/backend/http')
  await shotBoth(page, 'review-journal')
})
