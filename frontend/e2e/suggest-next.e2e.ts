/**
 * Spec checks for the change suggest-next (specs/agent-chat, "Suggest what to learn next"):
 * the "What next?" button on a roadmap page and its absence without an agent.
 *
 * The fake model (e2e/fake_llm.py) answers the button's question with one suggest_next call and
 * then "NEXT ok <domain> <n> <first title>". The ranking itself (Builds on a learned topic,
 * Nothing learned yet, Everything learned, Only the user's own progress) is not e2e-testable
 * without arranging lessons for a roadmap: backend pytest covers it.
 */
import { expect, test, type Page } from '@playwright/test'
import { OWNER_STATE } from '../playwright.config.ts'
import { randomUUID } from 'node:crypto'

const MEMBER_SECRET = `${randomUUID()}-Aa1`

const API = 'http://127.0.0.1:8001'
const FAKE = 'http://127.0.0.1:8002/v1'
const H = { 'X-LearningHub': '1' }
const SIGNED_OUT = { cookies: [], origins: [] }
const STAMP = Date.now().toString(36)
const EMAIL = `nextq-${STAMP}@example.test`
let provider = ''

async function shotBoth(page: Page, name: string) {
  for (const scheme of ['light', 'dark'] as const) {
    await page.emulateMedia({ colorScheme: scheme })
    await page.screenshot({ path: `e2e-results/screens/${name}${scheme === 'dark' ? '-dark' : ''}.png`, fullPage: true })
  }
  await page.emulateMedia({ colorScheme: 'light' })
}

test.afterAll(async ({ playwright }) => {
  const admin = await playwright.request.newContext({ storageState: OWNER_STATE })
  await admin.put(`${API}/api/agents/assistant/provider`, { headers: H, data: { primary_provider_id: null, fallback_provider_id: null } })
  if (provider) await admin.delete(`${API}/api/ai-providers/${provider}`, { headers: H })
  const users = (await (await admin.get(`${API}/api/admin/users`)).json()) as Array<{ id: string; email: string }>
  const u = users.find((x) => x.email === EMAIL)
  if (u) await admin.delete(`${API}/api/admin/users/${u.id}`, { headers: H, data: { confirm_email: EMAIL } })
  await admin.dispose()
})

test('Suggest what to learn next > What next? button: the question is sent, the assistant calls suggest_next and the answer shows', async ({
  page,
  request,
}) => {
  const res = await request.post(`${API}/api/ai-providers`, {
    headers: H,
    data: { name: `Suggest next ${STAMP}`, provider_type: 'local', model_name: 'fake-ok', base_url: FAKE, config: {} },
  })
  expect(res.status(), await res.text()).toBe(201)
  provider = (await res.json()).id as string
  const put = await request.put(`${API}/api/agents/assistant/provider`, {
    headers: H,
    data: { primary_provider_id: provider, fallback_provider_id: null },
  })
  expect(put.status(), await put.text()).toBe(200)

  await page.goto('/#/roadmap/backend')
  await page.getByRole('button', { name: 'What next?' }).click()
  const agent = page.getByRole('complementary', { name: 'Agent' })
  const log = agent.getByRole('log', { name: 'Conversation' })
  await expect(log).toContainText('What should I learn next in this roadmap (backend)?')
  await expect(log).toContainText(/NEXT ok backend [1-5] /)
  const steps = log.locator('details.agent-steps').last()
  await expect(steps).toContainText('Used 1 tool')
  await shotBoth(page, 'suggest-next-answer')
})

test('Suggest what to learn next > No agent: a member without a provider sees no What next? button', async ({ browser }) => {
  const context = await browser.newContext({ baseURL: 'http://127.0.0.1:5174', storageState: SIGNED_OUT })
  try {
    const signup = await context.request.post('/api/auth/signup', {
      headers: H,
      data: { email: EMAIL, password: MEMBER_SECRET, display_name: 'Next Member' },
    })
    expect(signup.status(), await signup.text()).toBe(201)
    const tz = await context.request.put('/api/auth/timezone', { headers: H, data: { timezone: 'UTC' } })
    expect(tz.ok(), await tz.text()).toBeTruthy()
    const page = await context.newPage()
    await page.goto('/#/roadmap/backend')
    await expect(page.getByRole('tab', { name: 'Backend', selected: true })).toBeVisible()
    await expect(page.getByRole('button', { name: 'What next?' })).toHaveCount(0)
    await shotBoth(page, 'suggest-next-no-agent')
  } finally {
    await context.close()
  }
})
