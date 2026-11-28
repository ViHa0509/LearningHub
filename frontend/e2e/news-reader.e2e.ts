/**
 * Spec checks for the change news-reader (specs/agent-chat): "Ask the agent" on a News item puts
 * the news id in the message, and the assistant reads that item with read_news (the fake model
 * answers "[news id: <id>]" with one read_news call, e2e/fake_llm.py).
 *
 * The item is a real row of the e2e database whose URL is a loopback address: the backend's safe
 * fetch refuses it before connecting, so this run also shows "Page cannot be read" and never
 * reaches the network. Reading a page's text, "Only News items are read" and the untrusted marker
 * are covered by backend/tests/test_news_tool.py with an injected fetch.
 */
import { execFileSync } from 'node:child_process'
import { expect as baseExpect, test, type Page } from '@playwright/test'
import { E2E_ENV, OWNER_STATE, venvBin } from '../playwright.config.ts'

test.describe.configure({ mode: 'serial', timeout: 120_000 })
const expect = baseExpect.configure({ timeout: 20_000 })

const API = 'http://127.0.0.1:8001'
const FAKE = 'http://127.0.0.1:8002'
const H = { 'X-LearningHub': '1' }
const STAMP = Date.now().toString(36)
const NEWS_ID = crypto.randomUUID()
const TITLE = `QC news reader ${STAMP}`
const URL = `https://127.0.0.1/qc-lab/news-reader-${STAMP}`

let provider: string | null = null

/** Test-only database access: add or remove the synthetic News item. */
function sql(statement: string) {
  const code = [
    'import os, sqlalchemy as sa',
    "e = sa.create_engine(os.environ['LH_DATABASE_URL'])",
    'with e.begin() as c:',
    `    c.execute(sa.text(${JSON.stringify(statement)}), {'id': os.environ['QC_ID'], 't': os.environ['QC_TITLE'], 'u': os.environ['QC_URL']})`,
  ].join(String.fromCharCode(10))
  execFileSync(venvBin('python'), ['-c', code], {
    env: { ...process.env, ...E2E_ENV, QC_ID: NEWS_ID, QC_TITLE: TITLE, QC_URL: URL },
    stdio: 'pipe',
  })
}

async function shotBoth(page: Page, name: string) {
  for (const scheme of ['light', 'dark'] as const) {
    await page.emulateMedia({ colorScheme: scheme })
    await page.screenshot({ path: `e2e-results/screens/${name}${scheme === 'dark' ? '-dark' : ''}.png`, fullPage: true })
  }
  await page.emulateMedia({ colorScheme: 'light' })
}

test.beforeAll(async ({ playwright }) => {
  sql("INSERT INTO news_items (id, source, title, url, published_at, summary) VALUES (:id, 'qc-lab', :t, :u, now(), 'A synthetic item.')")
  const admin = await playwright.request.newContext({ storageState: OWNER_STATE })
  const res = await admin.post(`${API}/api/ai-providers`, {
    headers: H,
    data: { name: `News reader ${STAMP}`, provider_type: 'local', model_name: 'fake-ok', base_url: `${FAKE}/v1`, config: {} },
  })
  expect(res.status(), await res.text()).toBe(201)
  provider = (await res.json()).id as string
  const put = await admin.put(`${API}/api/agents/assistant/provider`, {
    headers: H,
    data: { primary_provider_id: provider, fallback_provider_id: null },
  })
  expect(put.status(), await put.text()).toBe(200)
  await admin.dispose()
})

test.afterAll(async ({ playwright }) => {
  sql('DELETE FROM news_items WHERE id = :id OR (title = :t AND url = :u)')
  const admin = await playwright.request.newContext({ storageState: OWNER_STATE })
  await admin.put(`${API}/api/agents/assistant/provider`, { headers: H, data: { primary_provider_id: null, fallback_provider_id: null } })
  if (provider) await admin.delete(`${API}/api/ai-providers/${provider}`, { headers: H })
  await admin.dispose()
})

test('The assistant reads an item of the News list > Ask the agent names the item, Explain a news item and Page cannot be read', async ({
  page,
}) => {
  await page.goto('/#/news')
  const news = page.getByRole('region', { name: 'AI news' })
  const item = news.getByRole('listitem').filter({ hasText: TITLE })
  await item.getByRole('button', { name: 'Ask the agent' }).click()

  // Ask the agent names the item: title, URL and news id, nothing sent yet.
  const agent = page.getByRole('complementary', { name: 'Agent' })
  const box = agent.getByRole('textbox', { name: 'Message the agent' })
  await expect(box).toHaveValue(`Explain this news for me: ${TITLE} (${URL}) [news id: ${NEWS_ID}]`)
  const log = agent.getByRole('log', { name: 'Conversation' })
  await expect(log.getByRole('button', { name: 'Copy answer' })).toHaveCount(0)

  // Explain a news item: the assistant calls read_news for that id; the loopback page is refused.
  await box.press('Enter')
  await expect(log).toContainText(`NEWS error could not read ${URL}`)
  const steps = log.locator('details.agent-steps').last()
  await expect(steps).toContainText('Used 1 tool')
  await steps.locator('summary').click()
  await expect(steps).toContainText(`Error: could not read ${URL}`)
  await shotBoth(page, 'news-reader-answer')
})
