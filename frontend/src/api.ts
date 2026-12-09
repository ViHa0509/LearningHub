import { reportFailure, reportUnauthorized } from './lib/failures'

export interface DomainSummary {
  id: string
  title: string
  description: string | null
  node_count: number
  learned_nodes: number
  /** The learning field the area belongs to; null for the built-in IT roles. */
  field_id: string | null
  field_title: string
  /** The signed-in user owns the area's field (the built-in roles are never editable). */
  editable: boolean
}

/** One learning field (a home-page tab) with its areas; the virtual IT field has id `it`. */
export interface LearningField {
  id: string
  title: string
  order: number
  published: boolean
  editable: boolean
  areas: DomainSummary[]
}

export interface TopicInput {
  slug: string
  title: string
  description?: string | null
  parent?: string | null
}

export interface ProposedTopics {
  area: string
  topics: TopicInput[]
}

export interface RoadmapNode {
  id: string
  full_id: string
  title: string
  description: string | null
  parent: string | null
  order: number
}

export interface Roadmap {
  id: string
  title: string
  nodes: RoadmapNode[]
}

export interface NodeCounts {
  domain: string
  counts: Record<string, number>
  /** Short node ids (the part after `domain/`) that have a lesson of the current user. */
  lessons: string[]
}

export interface Note {
  id: string
  title: string
  original_name: string
  size_bytes: number
  node_id: string | null
  node_missing: boolean
  /** The group an unsorted note sits in (set by the note sorter or by the assistant). */
  category: string | null
  /** 'agent' for a note the assistant saved, 'import' for an uploaded page. */
  source: 'import' | 'agent'
  archived_at: string | null
  created_at: string
  updated_at: string
}

export interface NoteDetail extends Note {
  body_text: string
  content_sha256: string
}

export interface ImportOutcome {
  filename: string
  outcome: 'created' | 'duplicate' | 'rejected'
  reason: string | null
  note: Note | null
}

export type LessonSource = 'user' | 'agent' | 'import'

export interface Lesson {
  node_id: string
  body: string
  source: LessonSource | null
  updated_at: string | null
}

/** The text of a PDF or HTML page for the lesson editor (POST /api/lessons/extract-file); nothing is stored. */
export interface ExtractedFile {
  markdown: string
  /** The PDF's page count; null for an HTML page. */
  pages: number | null
  truncated: boolean
  /** Set when the file has no text or the text was cut at the limit. */
  warning: string | null
}

export type ProviderType = 'openai' | 'anthropic' | 'gemini' | 'local' | 'custom' | 'claude-code'

export type TestStatus =
  | 'ok'
  | 'auth_failed'
  | 'invalid_model'
  | 'unavailable'
  | 'timeout'
  | 'rate_limited'
  | 'invalid_config'

export interface ProviderConfig {
  temperature?: number
  max_tokens?: number
  top_p?: number
  top_k?: number
  timeout?: number
  frequency_penalty?: number
  presence_penalty?: number
  stop?: string[]
  seed?: number
  response_format?: 'text' | 'json'
  context_window?: number
  extra?: Record<string, unknown>
}

export interface ModelPreset {
  id: string
  context_window: number | null
  max_output: number | null
}

export interface ProviderTypeInfo {
  type: ProviderType
  label: string
  needs_key: boolean
  needs_base_url: boolean
  default_base_url: string | null
  params: string[]
  capabilities: string[]
  models: ModelPreset[]
}

export interface ProviderIn {
  name: string
  provider_type: ProviderType
  model_name: string
  api_key?: string
  base_url?: string
  is_active: boolean
  config: ProviderConfig
  /** Admin only: share with every user. Left out = unchanged on update, private on create. */
  shared?: boolean
}

export interface TestResult {
  status: TestStatus
  ok: boolean
  message: string
  latency_ms: number | null
  model: string
  tested_at: string
}

export interface ProviderUse {
  agent_id: string
  agent_name: string
  role: 'primary' | 'fallback'
}

export interface ProviderOut {
  id: string
  name: string
  provider_type: ProviderType
  model_name: string
  key_hint: string | null
  key_kind: 'api_key' | 'setup_token' | null
  has_key: boolean
  /** Shared with all users (set by the admin only). */
  shared: boolean
  base_url: string | null
  config: ProviderConfig
  is_active: boolean
  last_test: { status: TestStatus; message: string | null; latency_ms: number | null; at: string } | null
  last_success_at: string | null
  used_by: ProviderUse[]
  created_at: string
  updated_at: string
}

export interface ProviderRef {
  id: string
  name: string
  provider_type: ProviderType
  model_name: string
  is_active: boolean
  last_test_status: TestStatus | null
  /** A shared configuration of the admin (only name and model are real data for a member). */
  shared: boolean
}

export interface AgentOut {
  id: string
  name: string
  description: string
  primary: ProviderRef | null
  fallback: ProviderRef | null
  effective: ProviderRef | null
  effective_reason: 'override' | 'primary' | 'assistant' | 'default' | 'shared' | 'none'
  /** Internet search (Claude Code WebSearch) for this agent. */
  web_search: boolean
}

/** GET /api/agents/shared: how the asking user runs the agents and what is left of the shared daily limit. */
export interface SharedStatus {
  /** own: a usable configuration of the user's own; shared: the admin's shared one; none: neither. */
  mode: 'own' | 'shared' | 'none'
  used_today: number
  daily_limit: number
  /** The next 00:00 UTC as an ISO instant. */
  resets_at: string
  /** The shared provider the user ran on is gone (only with mode none). */
  withdrawn: boolean
}

/** A device sign-in in progress at the identity service (GET /api/kh, POST /api/kh/connect). */
export interface KhPending {
  verification_uri: string
  verification_uri_complete: string | null
  user_code: string
  /** Seconds between checks. */
  interval: number
  expires_at: string
}

/** GET /api/kh: whether the connector is set up, and this user's connection. Never holds a token. */
export interface KhStatus {
  available: boolean
  status: 'disconnected' | 'pending' | 'connected'
  email: string | null
  pending: KhPending | null
}

/** GET/PUT /api/github: whether a GitHub token is saved and its last 4 characters. Never holds the token. */
export interface GithubStatus {
  saved: boolean
  hint: string | null
}

/** POST /api/kh/connect/poll. `interval` is the new interval while pending; `reason` explains expired or denied. */
export interface KhPoll {
  status: 'pending' | 'connected' | 'expired' | 'denied'
  interval: number | null
  email: string | null
  reason: string | null
}

/** One app tool an agent may use; `agents` lists the agent ids that have it. */
export interface AgentTool {
  name: string
  description: string
  agents: string[]
}

/** GET/PUT /api/agents/{id}/tools: the tools attached to an agent and its own tools that are not. */
export interface AgentToolSet {
  agent_id: string
  attached: string[]
  available: string[]
}

/** The user's extra instructions and tool choice for one area; `tools` null means every tool. */
export interface AreaAgentSettings {
  domain_id: string
  title: string
  field_title: string | null
  editable: boolean
  instructions: string
  tools: string[] | null
}

/** One in-app notification; the text is built on the client from `kind` and `params`. */
export interface AppNotification {
  id: string
  kind: string
  params: Record<string, unknown>
  link: string | null
  created_at: string
  read_at: string | null
}

/** One reference link of a roadmap node, synced from roadmap.sh. */
export interface ResourceItem {
  url: string
  /** Free text from the source; shown as text only. */
  title: string
  /** official, course, book, article, opensource, video, roadmap, podcast or another type. */
  type: string
  source_ref: string
}

export interface NodeResources {
  node_id: string
  source: string
  commit: string | null
  synced_at: string | null
  source_url: string
  /** Ordered by type, then title. */
  items: ResourceItem[]
}

export interface ResourceSyncStatus {
  domain: string
  state: 'idle' | 'running' | 'done' | 'failed' | 'unavailable'
  commit: string | null
  nodes: number | null
  links: number | null
  error: string | null
  started_at: string | null
  finished_at: string | null
}

/** One stored news item; title and summary are untrusted feed text, shown as text only. */
export interface NewsItem {
  id: string
  source: string
  source_name: string
  title: string
  url: string
  published_at: string
  /** Plain text, at most 400 characters. */
  summary: string
}

export interface NewsSource {
  id: string
  name: string
  homepage: string
  count: number
  last_ok: boolean | null
  last_error: string | null
  last_fetched_at: string | null
}

export interface JournalItem {
  kind: 'note' | 'lesson' | 'exam' | 'review'
  title: string
  href: string
  at: string
}

export interface JournalDay {
  date: string
  count: number
  items: JournalItem[]
}

export interface ReviewTopic {
  node_id: string
  title: string
  domain_title: string
  due_at: string
  step: number
  last_reviewed_at: string | null
  note_count: number
  has_lesson: boolean
}

export interface ReviewList {
  due: ReviewTopic[]
  upcoming: ReviewTopic[]
}

export interface Journal {
  timezone: string
  days: JournalDay[]
  current_streak: number
  longest_streak: number
}

export interface NewsList {
  items: NewsItem[]
  sources: NewsSource[]
  last_refresh_at: string | null
  /** No refresh for an hour (or never). */
  stale: boolean
}

export interface NewsFilters {
  source?: string
  q?: string
}

export interface NewsQuery extends NewsFilters {
  limit?: number
  before?: string
}

export interface NewsSourceResult {
  id: string
  name: string
  /** null while the running refresh has not read the source yet. */
  ok: boolean | null
  items: number | null
  error: string | null
}

export interface NewsRefreshStatus {
  state: 'idle' | 'running' | 'done' | 'failed'
  started_at: string | null
  finished_at: string | null
  error: string | null
  sources: NewsSourceResult[]
}

export interface AgentAssignment {
  primary_provider_id: string | null
  fallback_provider_id: string | null
}

export interface FieldError {
  field: string
  msg: string
}

export interface ChatPage {
  kind: 'home' | 'roadmap' | 'lesson' | 'note'
  domain?: string
  node?: string
  note_id?: string
}

export interface ChatTurn {
  role: 'user' | 'assistant'
  content: string
  /** What the user typed (a skill message is sent expanded); stored with the chat, not sent to the model. */
  display?: string
}

export interface AgentStep {
  tool: string
  input: Record<string, unknown>
  summary: string
}

export type Effort = 'low' | 'medium' | 'high'

/** A text file sent with one chat message. */
export interface ChatAttachment {
  name: string
  text: string
}

export interface ChatReply {
  reply: string
  steps: AgentStep[]
  changed_lessons: string[]
  /** Ids of notes the assistant saved in this answer; the notes list is refreshed. */
  changed_notes?: string[]
  stopped: boolean
  provider: { id: string; name: string; model: string }
  fallback_used: boolean
  effort: Effort
  /** The stored chat this turn was saved in, and the ids of its two stored messages. */
  session: { id: string; title: string }
  user_message_id: string
  assistant_message_id: string
  /** Set by the outline agent: topics to review in the editor (nothing is saved). */
  proposed_topics?: ProposedTopics | null
  /** A2UI surfaces the agent made in this answer (quiz, practice, lesson). */
  surfaces?: SurfaceOut[]
}

/** A stored A2UI surface: the messages the renderer replays, in order. */
export interface SurfaceOut {
  id: string
  kind: 'quiz' | 'practice' | 'lesson'
  title: string
  messages: Record<string, unknown>[]
}

export interface ChatRequest {
  agent_id: string
  provider_id?: string
  messages: ChatTurn[]
  page: ChatPage
  effort?: Effort
  /** Text files for the last user message only. */
  attachments?: ChatAttachment[]
  /** Continue this stored chat: `messages` then holds only the new user message. */
  session_id?: string
  /** Retry from this stored user message of the chat: it and what follows are replaced. */
  retry_from?: string
  /** Made by the client per send; `stopAgentRun` ends this run. */
  run_id?: string
}

export interface ChatSessionSummary {
  id: string
  title: string
  created_at: string
  last_message_at: string
  message_count: number
}

/** A stored chat message; `attachments` are file names (their text is not stored). */
export interface StoredChatMessage {
  id: string
  role: 'user' | 'assistant'
  content: string
  display: string | null
  agent_id: string | null
  attachments: string[]
  steps: AgentStep[]
  stopped: boolean
  provider: { name: string; model: string } | null
  fallback_used: boolean
  effort: Effort | null
  created_at: string
  surfaces?: SurfaceOut[]
}

export interface ChatSessionDetail extends ChatSessionSummary {
  messages: StoredChatMessage[]
}

export type OAuthProvider = 'github' | 'google'

/** GET /api/auth/status: public, decides between the app and the auth pages. */
/** One OAuth provider's client setup (GET /api/settings/sign-in); the secret itself is never returned. */
export interface SignInProvider {
  client_id: string | null
  secret_hint: string | null
  /** Where the values in use come from: saved in the app, the environment, or nowhere. */
  source: 'app' | 'env' | null
  callback_url: string
}

export interface SignInSettings {
  public_url: string
  providers: Record<OAuthProvider, SignInProvider>
}

/** What a restore (or a sync) put on the server (POST /api/data/restore, /api/data/sync). */
export interface RestoreResult {
  counts: Partial<Record<'notes' | 'files' | 'lessons' | 'providers' | 'agent_providers' | 'agent_settings', number>>
  providers_needing_key: string[]
}

export interface SyncKeyStatus {
  active: boolean
  expires_at: string | null
}

/** The key is in the answer of its creation only. */
export interface NewSyncKey {
  key: string
  expires_at: string
}

export interface AuthStatus {
  auth_required: boolean
  has_owner: boolean
  providers: Record<OAuthProvider, { configured: boolean }>
  mail: { mode: 'smtp' | 'outbox' }
  /** The server's upload limit in bytes; absent on an older server. */
  max_upload_bytes?: number
}

export type Role = 'admin' | 'member'

/** The signed-in user (GET /api/auth/me). */
export interface Me {
  id: string
  role: Role
  email: string
  email_verified: boolean
  display_name: string | null
  bio: string | null
  avatar_url: string | null
  has_password: boolean
  linked: string[]
  /** IANA time zone the user chose; null until chosen. */
  timezone: string | null
  preferences: Preferences
}

export type AnswerLanguage = 'auto' | 'en' | 'vi'

export interface Preferences {
  answer_language: AnswerLanguage
  default_effort: Effort
}

/** A signed-in browser of the user (GET /api/auth/sessions). */
export interface AuthSession {
  id: string
  created_at: string
  last_seen_at: string
  expires_at: string
  user_agent: string | null
  ip: string | null
  current: boolean
}

/** A row of the Users page (GET /api/admin/users). */
export interface AdminUser {
  id: string
  email: string
  display_name: string | null
  role: Role
  created_at: string
  last_seen_at: string | null
  disabled: boolean
}

/** A pending invitation (GET /api/admin/invitations). */
export interface Invitation {
  id: string
  email: string
  created_at: string
  expires_at: string
  /** Only in the answer of creating it, and only when the server has no SMTP. */
  invite_url?: string
}

/** What an invitation link is for (GET /api/auth/invitation?token=). */
export interface InvitationInfo {
  email: string
  expires_at: string
}

export interface BankRules {
  questions: number
  minutes: number
  pass_mark: number
  critical_fails: boolean
  min_critical: number
  per_topic: Record<string, number>
}

export interface BankTopic {
  slug: string
  title: string
  count: number
}

export interface Bank {
  id: string
  area: string
  title: string
  rules: BankRules
  question_count: number
  critical_count: number
  topics: BankTopic[]
  /** Questions that name a picture which has not been uploaded yet. */
  images_missing: number
  /** The user's own bookmarks in this bank. */
  bookmarked_count: number
  created_at: string
}

/** A question as the browser sees it: never the correct option. */
export interface Question {
  id: string
  number: number
  topic: string
  text: string
  options: string[]
  critical: boolean
  has_image: boolean
  last_correct: boolean | null
  /** The option chosen in the last answer (1-based), null when not answered. */
  last_choice: number | null
  bookmarked: boolean
}

export interface PictureUpload {
  added: string[]
  unknown: string[]
  missing: number
}

export interface QuestionFilters {
  topic?: string
  critical?: boolean
  wrong?: boolean
  bookmarked?: boolean
}

export interface AnswerResult {
  correct: boolean
  /** The correct option, 1-based. */
  answer: number
  explanation: string | null
}

export interface ExamReviewItem {
  question_id: string
  number: number
  choice: number | null
  answer: number
  correct: boolean
  explanation: string | null
}

export interface ExamResult {
  score: number
  total: number
  passed: boolean
  /** Numbers of the critical questions answered wrong, when the rules make them fail the test. */
  failed_on_critical: number[]
  review: ExamReviewItem[]
}

export interface Exam {
  id: string
  bank_id: string
  started_at: string
  deadline: string
  submitted_at: string | null
  questions: Question[]
  answers: Record<string, number>
  result: ExamResult | null
}

export interface ExamSummary {
  id: string
  started_at: string
  submitted_at: string | null
  score: number | null
  total: number
  passed: boolean | null
}

/** One problem found in a bank file; `question` is null for a problem of the file itself. */
export interface BankProblem {
  question: number | null
  msg: string
}

export class ApiError extends Error {
  status: number
  /** Field errors of a 422 answer (`detail[].field`), with any `config.` prefix removed. */
  fields: FieldError[]
  /** The decoded JSON body of the error answer, when there was one. */
  body: unknown

  constructor(status: number, message: string, fields: FieldError[] = [], body: unknown = undefined) {
    super(message)
    this.status = status
    this.fields = fields
    this.body = body
  }
}

/** fetch that reports network errors and 5xx answers, so the health check runs at once. */
async function watchedFetch(path: string, init?: RequestInit): Promise<Response> {
  let response: Response
  try {
    response = await fetch(path, init)
  } catch (error) {
    reportFailure()
    throw error
  }
  if (response.status >= 500) reportFailure()
  // The session ended: the gate shows the login page. Auth routes answer 401 as part of their job.
  else if (response.status === 401 && !path.startsWith('/api/auth/')) reportUnauthorized()
  return response
}

export type HealthReason = 'server' | 'database'
export type Health = { state: 'ok' } | { state: 'down'; reason: HealthReason }

/** Checks `/api/health`; never throws. Any answer but 200 `{status: ok}` counts as down. */
async function health(): Promise<Health> {
  try {
    const response = await fetch('/api/health', { headers: { 'X-LearningHub': '1' } })
    const body = (await response.json().catch(() => null)) as { status?: unknown; reason?: unknown } | null
    if (response.ok && body?.status === 'ok') return { state: 'ok' }
    if (response.status === 503 && body?.reason === 'database') return { state: 'down', reason: 'database' }
    return { state: 'down', reason: 'server' }
  } catch {
    return { state: 'down', reason: 'server' }
  }
}

/** `fetched`: an answer already received (chatStream reads errors and plain answers here). */
async function request<T>(path: string, init?: RequestInit, fetched?: Response): Promise<T> {
  // The backend refuses changes without this header, so other origins (imported pages) cannot make them.
  const response =
    fetched ??
    (await watchedFetch(path, {
      ...init,
      headers: { ...(init?.headers as Record<string, string> | undefined), 'X-LearningHub': '1' },
    }))
  if (!response.ok) {
    let message = `${response.status} ${response.statusText}`
    let fields: FieldError[] = []
    let body: unknown
    try {
      body = await response.json()
      const detail = (body as { detail?: unknown }).detail
      if (typeof detail === 'string') message = detail
      // FastAPI validation errors: a list of {msg}, ours also carry {field}
      else if (Array.isArray(detail)) {
        const items = detail as { field?: string; msg?: string }[]
        const clean = (m?: string) => (m ?? '').replace(/^Value error, /, '')
        fields = items
          .filter((d) => typeof d.field === 'string')
          .map((d) => ({ field: (d.field as string).split('.').pop() as string, msg: clean(d.msg) }))
        message = items.map((d) => clean(d.msg)).filter(Boolean).join('; ')
      }
    } catch {
      // keep the status text
    }
    throw new ApiError(response.status, message, fields, body)
  }
  if (response.status === 204) return undefined as T
  return (await response.json()) as T
}

/** One event of a streamed agent answer (change agent-streaming). */
export type ChatStreamEvent = { type: 'text'; text: string } | { type: 'step'; step: AgentStep }

type StreamLine =
  | ChatStreamEvent
  | { type: 'done'; answer: ChatReply }
  | { type: 'error'; status: number; detail: string }

/**
 * POST /api/agent/chat as a stream: text and steps go to `onEvent` while the agent works; resolves
 * with the final answer. A plain JSON answer (a proxy or mock that does not stream) is the answer.
 */
async function chatStream(body: ChatRequest, onEvent: (event: ChatStreamEvent) => void): Promise<ChatReply> {
  const init = json('POST', body)
  const response = await watchedFetch('/api/agent/chat', {
    ...init,
    headers: { ...(init.headers as Record<string, string>), 'X-LearningHub': '1', Accept: 'application/x-ndjson' },
  })
  if (!response.ok || !(response.headers.get('Content-Type') ?? '').includes('ndjson')) {
    // Errors and plain answers are read exactly as request() reads them.
    return request<ChatReply>('/api/agent/chat', undefined, response)
  }
  let answer: ChatReply | null = null
  const handle = (line: string) => {
    if (!line.trim()) return
    const event = JSON.parse(line) as StreamLine
    if (event.type === 'done') answer = event.answer
    else if (event.type === 'error') throw new ApiError(event.status, event.detail)
    else onEvent(event)
  }
  const decoder = new TextDecoder()
  let rest = ''
  if (response.body) {
    const reader = response.body.getReader()
    for (;;) {
      const { done, value } = await reader.read()
      if (done) break
      const lines = (rest + decoder.decode(value, { stream: true })).split('\n')
      rest = lines.pop() ?? ''
      lines.forEach(handle)
    }
  }
  handle(rest + decoder.decode())
  if (!answer) throw new ApiError(502, 'The agent answer ended early')
  return answer
}

/** The biggest part of a restore upload; one request must stay under the host's body limit. */
export const RESTORE_PART_SIZE = 4 * 1024 * 1024

/** The SHA-256 of a whole file as lower-case hex, computed in the browser. */
async function sha256Hex(file: Blob): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', await file.arrayBuffer())
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join('')
}

export interface TopicHit {
  node_id: string
  title: string
  domain_title: string
}

export interface LessonHit {
  node_id: string
  title: string
  domain_title: string
  source: string
  snippet: string
}

export interface NoteHit {
  id: string
  title: string
  node_id: string | null
  snippet: string
}

/** GET /api/search: the three groups of the top-bar search (spec: app-search). */
export interface SearchResult {
  query: string
  topics: TopicHit[]
  lessons: LessonHit[]
  notes: NoteHit[]
}

const json = (method: string, body: unknown): RequestInit => ({
  method,
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify(body),
})

export const api = {
  health,
  domains: () => request<DomainSummary[]>('/api/domains'),
  search: (q: string) => request<SearchResult>(`/api/search?q=${encodeURIComponent(q)}`),
  roadmap: (domain: string) => request<Roadmap>(`/api/domains/${domain}/roadmap`),
  counts: (domain: string) => request<NodeCounts>(`/api/domains/${domain}/counts`),
  notifications: (before?: string) =>
    request<AppNotification[]>(`/api/notifications${before ? `?before=${encodeURIComponent(before)}` : ''}`),
  unreadCount: () => request<{ count: number }>('/api/notifications/unread-count'),
  markNotificationRead: (id: string) => request<void>(`/api/notifications/${id}/read`, { method: 'POST' }),
  markAllNotificationsRead: () => request<void>('/api/notifications/read-all', { method: 'POST' }),
  fields: () => request<LearningField[]>('/api/fields'),
  createField: (title: string) => request<LearningField>('/api/fields', json('POST', { title })),
  updateField: (id: string, change: { title?: string; order?: number; published?: boolean }) =>
    request<LearningField>(`/api/fields/${id}`, json('PATCH', change)),
  deleteField: (id: string) => request<void>(`/api/fields/${id}`, { method: 'DELETE' }),
  createArea: (fieldId: string, area: { slug: string; title: string; description?: string }) =>
    request<DomainSummary>(`/api/fields/${fieldId}/areas`, json('POST', area)),
  updateArea: (slug: string, change: { title?: string; description?: string; order?: number }) =>
    request<DomainSummary>(`/api/areas/${slug}`, json('PATCH', change)),
  deleteArea: (slug: string) => request<void>(`/api/areas/${slug}`, { method: 'DELETE' }),
  saveTopics: (slug: string, topics: TopicInput[]) =>
    request<Roadmap>(`/api/areas/${slug}/topics`, json('PUT', { topics })),
  banks: (area: string) => request<Bank[]>(`/api/areas/${area}/banks`),
  /** Imports a question bank (.json or .zip). A 422 carries the problems in `ApiError.body.detail`. */
  importBank: (area: string, file: File) => {
    const form = new FormData()
    form.append('file', file)
    return request<Bank>(`/api/areas/${area}/banks`, { method: 'POST', body: form })
  },
  /** Adds pictures (image files and/or zips) to a bank; one request must stay under the host's body limit. */
  addBankPictures: (bank: string, files: File[]) => {
    const form = new FormData()
    for (const file of files) form.append('files', file)
    return request<PictureUpload>(`/api/banks/${bank}/images`, { method: 'POST', body: form })
  },
  bankQuestions: (bank: string, filters: QuestionFilters = {}) => {
    const params = new URLSearchParams()
    if (filters.topic) params.set('topic', filters.topic)
    if (filters.critical) params.set('critical', 'true')
    if (filters.wrong) params.set('wrong', 'true')
    if (filters.bookmarked) params.set('bookmarked', 'true')
    const search = params.toString()
    return request<Question[]>(`/api/banks/${bank}/questions${search ? `?${search}` : ''}`)
  },
  questionImageUrl: (id: string) => `/api/questions/${id}/image`,
  answerQuestion: (id: string, choice: number) =>
    request<AnswerResult>(`/api/questions/${id}/answer`, json('POST', { choice })),
  setBookmark: (id: string, bookmarked: boolean) =>
    request<{ bookmarked: boolean }>(`/api/questions/${id}/bookmark`, json('PUT', { bookmarked })),
  startExam: (bank: string) => request<Exam>(`/api/banks/${bank}/exams`, { method: 'POST' }),
  bankExams: (bank: string) => request<ExamSummary[]>(`/api/banks/${bank}/exams`),
  exam: (id: string) => request<Exam>(`/api/exams/${id}`),
  saveExamAnswers: (id: string, answers: Record<string, number>) =>
    request<unknown>(`/api/exams/${id}/answers`, json('PUT', { answers })),
  submitExam: (id: string, answers: Record<string, number>) =>
    request<Exam>(`/api/exams/${id}/submit`, json('POST', { answers })),
  notes: () => request<Note[]>('/api/notes'),
  archivedNotes: () => request<Note[]>('/api/notes?archived=true'),
  /** Imports files in one request. */
  importFiles: (files: File[]) => {
    const form = new FormData()
    for (const file of files) form.append('files', file)
    return request<{ results: ImportOutcome[] }>('/api/notes/import', {
      method: 'POST',
      body: form,
    })
  },
  rename: (id: string, title: string) => request<Note>(`/api/notes/${id}`, json('PATCH', { title })),
  link: (id: string, nodeId: string | null) =>
    request<Note>(`/api/notes/${id}`, json('PATCH', { node_id: nodeId })),
  setArchived: (id: string, archived: boolean) =>
    request<Note>(`/api/notes/${id}`, json('PATCH', { archived })),
  /** Groups the unsorted notes with the Note sorter agent. */
  categorize: () => request<{ grouped: number; groups: number }>('/api/notes/categorize', json('POST', {})),
  renameCategory: (from: string, to: string) =>
    request<{ renamed: number }>('/api/notes/categories/rename', json('POST', { from, to })),
  remove: (id: string) => request<void>(`/api/notes/${id}`, { method: 'DELETE' }),
  originalUrl: (id: string) => `/api/notes/${id}/original`,
  /** The note's page in its own isolated tab, which opens the print dialog (Save as PDF). */
  printUrl: (id: string) => `/api/notes/${id}/print`,
  note: (id: string) => request<NoteDetail>(`/api/notes/${id}`),
  /** The page's HTML source, for the editor. */
  noteSource: async (id: string) => {
    const response = await watchedFetch(`/api/notes/${id}/original`)
    if (!response.ok) throw new ApiError(response.status, `${response.status} ${response.statusText}`)
    return response.text()
  },
  saveContent: (id: string, html: string, baseSha: string) =>
    request<NoteDetail>(`/api/notes/${id}/content`, json('PUT', { html, base_sha256: baseSha })),
  providerTypes: () => request<ProviderTypeInfo[]>('/api/ai-providers/types'),
  providers: () => request<ProviderOut[]>('/api/ai-providers'),
  provider: (id: string) => request<ProviderOut>(`/api/ai-providers/${id}`),
  createProvider: (body: ProviderIn) => request<ProviderOut>('/api/ai-providers', json('POST', body)),
  updateProvider: (id: string, body: ProviderIn) =>
    request<ProviderOut>(`/api/ai-providers/${id}`, json('PUT', body)),
  deleteProvider: (id: string) => request<void>(`/api/ai-providers/${id}`, { method: 'DELETE' }),
  testSavedProvider: (id: string) =>
    request<TestResult>(`/api/ai-providers/${id}/test`, { method: 'POST' }),
  testProviderSettings: (body: ProviderIn, providerId?: string) =>
    request<TestResult>(
      '/api/ai-providers/test',
      json('POST', providerId ? { ...body, provider_id: providerId } : body),
    ),
  providerModels: (id: string) => request<{ models: string[] }>(`/api/ai-providers/${id}/models`),
  agents: () => request<AgentOut[]>('/api/agents'),
  sharedStatus: () => request<SharedStatus>('/api/agents/shared'),
  assignAgent: (id: string, body: AgentAssignment) =>
    request<AgentOut>(`/api/agents/${id}/provider`, json('PUT', body)),
  saveAgentSettings: (id: string, body: { web_search: boolean }) =>
    request<AgentOut>(`/api/agents/${id}/settings`, json('PUT', body)),
  kh: () => request<KhStatus>('/api/kh'),
  khConnect: () => request<KhPending>('/api/kh/connect', { method: 'POST' }),
  khPoll: () => request<KhPoll>('/api/kh/connect/poll', { method: 'POST' }),
  khDisconnect: () => request<void>('/api/kh', { method: 'DELETE' }),
  github: () => request<GithubStatus>('/api/github'),
  saveGithub: (token: string) => request<GithubStatus>('/api/github', json('PUT', { token })),
  removeGithub: () => request<void>('/api/github', { method: 'DELETE' }),
  agentTools: () => request<AgentTool[]>('/api/agents/tools'),
  agentToolSet: (id: string) => request<AgentToolSet>(`/api/agents/${id}/tools`),
  saveAgentToolSet: (id: string, attached: string[]) =>
    request<AgentToolSet>(`/api/agents/${id}/tools`, json('PUT', { attached })),
  areaAgents: () => request<AreaAgentSettings[]>('/api/agents/areas'),
  saveAreaAgents: (domain: string, body: { instructions: string; tools: string[] | null }) =>
    request<AreaAgentSettings>(`/api/agents/areas/${domain}`, json('PUT', body)),
  chat: (body: ChatRequest) => request<ChatReply>('/api/agent/chat', json('POST', body)),
  chatStream,
  /** Asks the running chat turn to stop; answers 204 whatever the run is. */
  stopAgentRun: (runId: string) => request<void>(`/api/agent/runs/${runId}/stop`, { method: 'POST' }),
  a2uiAction: (surfaceId: string, action: Record<string, unknown>) =>
    request<{ messages: Record<string, unknown>[] }>(`/api/a2ui/surfaces/${surfaceId}/actions`, json('POST', action)),
  chatSessions: () => request<{ sessions: ChatSessionSummary[]; total: number }>('/api/agent/sessions'),
  chatSession: (id: string) => request<ChatSessionDetail>(`/api/agent/sessions/${id}`),
  renameChatSession: (id: string, title: string) =>
    request<ChatSessionSummary>(`/api/agent/sessions/${id}`, json('PATCH', { title })),
  deleteChatSession: (id: string) => request<void>(`/api/agent/sessions/${id}`, { method: 'DELETE' }),
  lesson: (domain: string, node: string) => request<Lesson>(`/api/lessons/${domain}/${node}`),
  saveLesson: (domain: string, node: string, body: string, source: LessonSource = 'user') =>
    request<Lesson>(`/api/lessons/${domain}/${node}`, json('PUT', { body, source })),
  extractLessonFile: (file: File) => {
    const form = new FormData()
    form.append('file', file)
    return request<ExtractedFile>('/api/lessons/extract-file', { method: 'POST', body: form })
  },
  resources: (domain: string, node: string) => request<NodeResources>(`/api/resources/${domain}/${node}`),
  /** The domain's sync status; null when the domain has no resource mapping (404). */
  /** null when the roadmap has no resource mapping (it cannot be synced). */
  resourceSyncStatus: async (domain: string): Promise<ResourceSyncStatus | null> => {
    const status = await request<ResourceSyncStatus>(`/api/resources/sync/${domain}`)
    return status.state === 'unavailable' ? null : status
  },
  startResourceSync: (domain: string) =>
    request<ResourceSyncStatus>('/api/resources/sync', json('POST', { domain })),
  news: (query: NewsQuery = {}) => {
    const params = new URLSearchParams()
    if (query.source) params.set('source', query.source)
    if (query.q) params.set('q', query.q)
    if (query.limit !== undefined) params.set('limit', String(query.limit))
    if (query.before) params.set('before', query.before)
    const search = params.toString()
    return request<NewsList>(search ? `/api/news?${search}` : '/api/news')
  },
  journal: () => request<Journal>('/api/journal'),
  review: () => request<ReviewList>('/api/review'),
  reviewCount: () => request<{ due: number }>('/api/review/count'),
  markReview: (nodeId: string, result: 'remembered' | 'forgot') =>
    request<ReviewTopic>(`/api/review/${nodeId}`, json('POST', { result })),
  newsRefreshStatus: () => request<NewsRefreshStatus>('/api/news/refresh'),
  startNewsRefresh: () => request<NewsRefreshStatus>('/api/news/refresh', { method: 'POST' }),
  authStatus: () => request<AuthStatus>('/api/auth/status'),
  /** The signed-in Owner, or null without a session (401). */
  me: async (): Promise<Me | null> => {
    try {
      return await request<Me>('/api/auth/me')
    } catch (error) {
      if (error instanceof ApiError && error.status === 401) return null
      throw error
    }
  },
  signup: (body: { email: string; password: string; display_name?: string }) =>
    request<Me>('/api/auth/signup', json('POST', body)),
  login: (email: string, password: string) => request<Me>('/api/auth/login', json('POST', { email, password })),
  /** Stores the user's time zone (an IANA name); answers the updated user. */
  setTimezone: (timezone: string) => request<Me>('/api/auth/timezone', json('PUT', { timezone })),
  updateProfile: (display_name: string, bio: string) =>
    request<Me>('/api/auth/profile', json('PUT', { display_name, bio })),
  uploadAvatar: (file: File) => {
    const form = new FormData()
    form.append('file', file)
    return request<Me>('/api/auth/avatar', { method: 'POST', body: form })
  },
  removeAvatar: () => request<Me>('/api/auth/avatar', { method: 'DELETE' }),
  requestEmailChange: (email: string) => request<{ message: string }>('/api/auth/email', json('POST', { email })),
  confirmEmailChange: (token: string) => request<Me>('/api/auth/email/confirm', json('POST', { token })),
  deleteAccount: (confirm_email: string) => request<void>('/api/auth/account', json('DELETE', { confirm_email })),
  logout: () => request<void>('/api/auth/logout', { method: 'POST' }),
  /** `current` is left empty when the account has no password yet. */
  changePassword: (current: string, next: string) =>
    request<void>('/api/auth/password', json('POST', { current, new: next })),
  unlinkIdentity: (provider: OAuthProvider) => request<Me>(`/api/auth/identities/${provider}`, { method: 'DELETE' }),
  /** Where Link goes: the server signs the user in at the provider and returns to Security. */
  oauthLinkUrl: (provider: OAuthProvider) => `/api/auth/oauth/${provider}/link`,
  authSessions: () => request<AuthSession[]>('/api/auth/sessions'),
  revokeAuthSession: (id: string) => request<void>(`/api/auth/sessions/${id}`, { method: 'DELETE' }),
  logoutOthers: () => request<{ revoked: number }>('/api/auth/sessions/logout-others', { method: 'POST' }),
  setPreferences: (body: Preferences) => request<Me>('/api/auth/preferences', json('PUT', body)),
  deleteAllNotes: () => request<void>('/api/notes', json('DELETE', { confirm: 'DELETE' })),
  forgotPassword: (email: string) => request<{ message: string }>('/api/auth/forgot', json('POST', { email })),
  resetPassword: (token: string, password: string) =>
    request<Me>('/api/auth/reset', json('POST', { token, password })),
  requestMagicLink: (email: string) => request<{ message: string }>('/api/auth/magic', json('POST', { email })),
  consumeMagicLink: (token: string) => request<Me>('/api/auth/magic/consume', json('POST', { token })),
  verifyEmail: (token: string) => request<{ email_verified: boolean }>('/api/auth/verify', json('POST', { token })),
  resendVerification: () => request<{ message: string }>('/api/auth/verify/resend', { method: 'POST' }),
  adminUsers: () => request<AdminUser[]>('/api/admin/users'),
  adminInvitations: () => request<Invitation[]>('/api/admin/invitations'),
  invite: (email: string) => request<Invitation>('/api/admin/invitations', json('POST', { email })),
  revokeInvitation: (id: string) => request<void>(`/api/admin/invitations/${id}`, { method: 'DELETE' }),
  setUserDisabled: (id: string, disabled: boolean) =>
    request<AdminUser>(`/api/admin/users/${id}/disabled`, json('PUT', { disabled })),
  deleteUser: (id: string, confirmEmail: string) =>
    request<void>(`/api/admin/users/${id}`, json('DELETE', { confirm_email: confirmEmail })),
  invitation: (token: string) => request<InvitationInfo>(`/api/auth/invitation?token=${encodeURIComponent(token)}`),
  acceptInvitation: (body: { token: string; password: string; display_name?: string }) =>
    request<Me>('/api/auth/invitation/accept', json('POST', body)),
  signInSettings: () => request<SignInSettings>('/api/settings/sign-in'),
  /** client_secret is left out to keep the secret already saved. */
  saveSignIn: (provider: OAuthProvider, body: { client_id: string; client_secret?: string }) =>
    request<SignInSettings>(`/api/settings/sign-in/${provider}`, json('PUT', body)),
  /** Answers 204 with no body; read the settings again afterwards. */
  removeSignIn: (provider: OAuthProvider) =>
    request<void>(`/api/settings/sign-in/${provider}`, { method: 'DELETE' }),
  backupUrl: '/api/data/backup',
  /**
   * Restores a backup by uploading it in parts (one after another), then finishing with the
   * whole file's SHA-256. Any failed step throws and the server restores nothing.
   */
  restoreBackup: async (
    file: File,
    onProgress?: (progress: { part: number; parts: number }) => void,
    partSize: number = RESTORE_PART_SIZE,
  ): Promise<RestoreResult> => {
    const parts = Math.max(1, Math.ceil(file.size / partSize))
    const sha256 = await sha256Hex(file)
    const failed = (error: unknown) =>
      new Error(`Upload failed: ${error instanceof Error ? error.message : 'the request failed'}`)
    let upload_id: string
    try {
      ;({ upload_id } = await request<{ upload_id: string }>('/api/data/restore/upload', { method: 'POST' }))
    } catch (error) {
      throw failed(error)
    }
    for (let index = 0; index < parts; index++) {
      onProgress?.({ part: index + 1, parts })
      try {
        await request<{ size: number }>(`/api/data/restore/upload/${upload_id}/${index}`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/octet-stream' },
          body: file.slice(index * partSize, (index + 1) * partSize),
        })
      } catch (error) {
        throw failed(error)
      }
    }
    return request<RestoreResult>(
      `/api/data/restore/upload/${upload_id}/finish`,
      json('POST', { parts, sha256, confirm: 'REPLACE' }),
    )
  },
  syncKeyStatus: () => request<SyncKeyStatus>('/api/data/sync-key'),
  createSyncKey: () => request<NewSyncKey>('/api/data/sync-key', { method: 'POST' }),
  revokeSyncKey: () => request<void>('/api/data/sync-key', { method: 'DELETE' }),
  sendSync: (targetUrl: string, key: string) =>
    request<RestoreResult>('/api/data/sync', json('POST', { target_url: targetUrl, key })),
  /** Where Continue with GitHub/Google goes; the server redirects back to `next` (an app hash). */
  oauthStartUrl: (provider: OAuthProvider, next: string) =>
    `/api/auth/oauth/${provider}/start?next=${encodeURIComponent(next)}`,
}

export const queryKeys = {
  health: ['health'] as const,
  domains: ['domains'] as const,
  fields: ['fields'] as const,
  notifications: ['notifications'] as const,
  unreadCount: ['notifications', 'unread-count'] as const,
  search: (q: string) => ['search', q] as const,
  roadmap: (domain: string) => ['roadmap', domain] as const,
  counts: (domain: string) => ['counts', domain] as const,
  banks: (area: string) => ['banks', area] as const,
  /** Every question list of a bank (prefix of the filtered lists). */
  bankQuestions: (bank: string) => ['bank-questions', bank] as const,
  /** One filtered list of a bank (the practice browser's set). */
  bankSet: (bank: string, filters: QuestionFilters) => ['bank-questions', bank, filters] as const,
  exam: (id: string) => ['exam', id] as const,
  bankExams: (bank: string) => ['bank-exams', bank] as const,
  notes: ['notes'] as const,
  archivedNotes: ['notes', 'archived'] as const,
  lesson: (domain: string, node: string) => ['lesson', domain, node] as const,
  providers: ['ai-providers'] as const,
  provider: (id: string) => ['ai-providers', id] as const,
  providerTypes: ['ai-provider-types'] as const,
  agents: ['agents'] as const,
  /** Under `agents`, so refreshing the agents refreshes it too. */
  sharedStatus: ['agents', 'shared'] as const,
  kh: ['kh'] as const,
  agentTools: ['agent-tools'] as const,
  areaAgents: ['area-agents'] as const,
  /** The list of stored chats (prefix of `chatSession`). */
  chatSessions: ['chat-sessions'] as const,
  chatSession: (id: string) => ['chat-sessions', id] as const,
  resources: (domain: string, node: string) => ['resources', domain, node] as const,
  /** Every node's references of a domain (prefix of `resources`). */
  domainResources: (domain: string) => ['resources', domain] as const,
  resourceSync: (domain: string) => ['resource-sync', domain] as const,
  /** Every news list (prefix of `newsList`). */
  news: ['news'] as const,
  journal: ['journal'] as const,
  /** Every review query (prefix of the count). */
  review: ['review'] as const,
  reviewCount: ['review', 'count'] as const,
  newsList: (filters: NewsFilters) => ['news', 'list', filters.source ?? '', filters.q ?? ''] as const,
  newsRefresh: ['news-refresh'] as const,
  /** Every auth query (prefix of the two below). */
  auth: ['auth'] as const,
  authStatus: ['auth', 'status'] as const,
  authSessions: ['auth', 'sessions'] as const,
  me: ['auth', 'me'] as const,
  signInSettings: ['settings', 'sign-in'] as const,
  adminUsers: ['admin', 'users'] as const,
  adminInvitations: ['admin', 'invitations'] as const,
  syncKey: ['data', 'sync-key'] as const,
}
