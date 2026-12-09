import { vi } from 'vitest'
import type {
  KhPending,
  Bank,
  BankRules,
  AgentStep,
  AppNotification,
  ChatSessionDetail,
  AdminUser,
  AgentOut,
  Invitation,
  Role,
  ChatReply,
  ChatRequest,
  ExtractedFile,
  ImportOutcome,
  Lesson,
  Journal,
  ReviewList,
  ReviewTopic,
  NewsItem,
  NewsRefreshStatus,
  Note,
  OAuthProvider,
  Preferences,
  RestoreResult,
  ProviderIn,
  ProviderOut,
  ProviderRef,
  ProviderType,
  ProviderTypeInfo,
  ResourceItem,
  ResourceSyncStatus,
  Roadmap,
  SearchResult,
  TestResult,
  TopicInput,
} from '../api'

export const backend: Roadmap = {
  id: 'backend',
  title: 'Backend',
  nodes: [
    { id: 'apis', full_id: 'backend/apis', title: 'APIs', description: null, parent: null, order: 0 },
    {
      id: 'caching',
      full_id: 'backend/caching',
      title: 'Caching',
      description: 'Keeping hot data close.',
      parent: null,
      order: 1,
    },
    { id: 'redis', full_id: 'backend/redis', title: 'Redis', description: null, parent: 'caching', order: 0 },
    { id: 'auth', full_id: 'backend/auth', title: 'Auth', description: null, parent: null, order: 2 },
  ],
}

export const devops: Roadmap = {
  id: 'devops',
  title: 'DevOps',
  nodes: [
    { id: 'ci-cd', full_id: 'devops/ci-cd', title: 'CI/CD', description: null, parent: null, order: 0 },
    { id: 'docker', full_id: 'devops/docker', title: 'Docker', description: null, parent: null, order: 1 },
  ],
}

function stub(id: string, title: string): Roadmap {
  return {
    id,
    title,
    nodes: [
      { id: 'basics', full_id: `${id}/basics`, title: 'Basics', description: null, parent: null, order: 0 },
      { id: 'tools', full_id: `${id}/tools`, title: 'Tools', description: null, parent: null, order: 1 },
    ],
  }
}

export const frontend = stub('frontend', 'Frontend')
export const qa = stub('qa', 'QA')
export const dataEngineer = stub('data-engineer', 'Data Engineer')
export const aiEngineer = stub('ai-engineer', 'AI Engineer')

export const TYPES: ProviderTypeInfo[] = [
  {
    type: 'openai',
    label: 'OpenAI',
    needs_key: true,
    needs_base_url: false,
    default_base_url: 'https://api.openai.com/v1',
    params: ['temperature', 'max_tokens', 'top_p', 'timeout', 'context_window', 'frequency_penalty', 'presence_penalty', 'stop', 'seed', 'response_format'],
    capabilities: ['Chat', 'Tool use', 'JSON mode'],
    models: [{ id: 'gpt-5.5', context_window: 400000, max_output: 128000 }],
  },
  {
    type: 'anthropic',
    label: 'Anthropic',
    needs_key: true,
    needs_base_url: false,
    default_base_url: null,
    params: ['temperature', 'max_tokens', 'top_p', 'timeout', 'context_window', 'top_k', 'stop'],
    capabilities: ['Chat', 'Tool use'],
    models: [
      { id: 'claude-sonnet-5-5', context_window: 200000, max_output: 64000 },
      { id: 'claude-haiku-5-5', context_window: 200000, max_output: 32000 },
    ],
  },
  {
    type: 'gemini',
    label: 'Google Gemini',
    needs_key: true,
    needs_base_url: false,
    default_base_url: 'https://generativelanguage.googleapis.com/v1beta/openai/',
    params: ['temperature', 'max_tokens', 'top_p', 'timeout', 'context_window', 'frequency_penalty', 'presence_penalty', 'stop', 'seed', 'response_format'],
    capabilities: ['Chat', 'Tool use'],
    models: [{ id: 'gemini-3-pro', context_window: 1000000, max_output: 64000 }],
  },
  {
    type: 'local',
    label: 'Local (Ollama, LM Studio)',
    needs_key: false,
    needs_base_url: true,
    default_base_url: 'http://localhost:11434/v1',
    params: ['temperature', 'max_tokens', 'top_p', 'timeout', 'context_window', 'frequency_penalty', 'presence_penalty', 'stop', 'seed', 'response_format'],
    capabilities: ['Chat'],
    models: [{ id: 'gemma3', context_window: null, max_output: null }],
  },
  {
    type: 'custom',
    label: 'Custom (OpenAI-compatible)',
    needs_key: false,
    needs_base_url: true,
    default_base_url: null,
    params: ['temperature', 'max_tokens', 'top_p', 'timeout', 'context_window', 'frequency_penalty', 'presence_penalty', 'stop', 'seed', 'response_format'],
    capabilities: ['Chat'],
    models: [],
  },
  {
    type: 'claude-code',
    label: 'Claude Code (subscription)',
    needs_key: false,
    needs_base_url: false,
    default_base_url: null,
    params: ['timeout'],
    capabilities: ['Chat'],
    models: [
      { id: 'sonnet', context_window: null, max_output: null },
      { id: 'opus', context_window: null, max_output: null },
      { id: 'haiku', context_window: null, max_output: null },
    ],
  },
]

const ALL_AGENTS = ['assistant', 'lesson-writer', 'outline']
const READ_AGENTS = [...ALL_AGENTS, 'a2ui']
/** The app tools of GET /api/agents/tools, in the backend's order. */
export const AGENT_TOOLS = [
  { name: 'search_notes', description: 'Search the notes by text.', agents: READ_AGENTS },
  { name: 'read_note', description: 'Read one note.', agents: READ_AGENTS },
  { name: 'list_roadmap', description: 'List the topics of a roadmap.', agents: READ_AGENTS },
  { name: 'read_lesson', description: 'Read the lesson of a topic.', agents: READ_AGENTS },
  { name: 'write_lesson', description: 'Write or update the lesson of a topic.', agents: ALL_AGENTS },
  { name: 'list_node_resources', description: 'List the reference links of a topic.', agents: ALL_AGENTS },
  { name: 'fetch_reference', description: 'Fetch the text of a reference link.', agents: ALL_AGENTS },
  { name: 'save_learned_note', description: 'Save what was learned as a note.', agents: ['assistant'] },
  { name: 'propose_topics', description: 'Propose the topics of an area.', agents: ['outline'] },
]

export const AGENT_DEFS = [
  { id: 'assistant', name: 'Learning assistant', description: 'The chat panel.' },
  { id: 'lesson-writer', name: 'Lesson writer', description: 'Drafts lessons.' },
]

let providerSeq = 0
let chatSeq = 0
const keyKind = (key: string) => (key.startsWith('sk-ant-oat') ? 'setup_token' : 'api_key')

export function makeProvider(name: string, type: ProviderType, model: string, extra: Partial<ProviderOut> = {}): ProviderOut {
  providerSeq += 1
  const needsKey = TYPES.find((t) => t.type === type)?.needs_key ?? false
  return {
    id: `p${providerSeq}`,
    name,
    provider_type: type,
    model_name: model,
    key_hint: needsKey ? '…1234' : null,
    key_kind: needsKey ? 'api_key' : null,
    has_key: needsKey,
    shared: false,
    base_url: null,
    config: {},
    is_active: true,
    last_test: null,
    last_success_at: null,
    used_by: [],
    created_at: '2026-11-06T00:00:00Z',
    updated_at: '2026-11-06T00:00:00Z',
    ...extra,
  }
}

/** Two active configurations, the usual starting point of a test. */
export function twoProviders(): ProviderOut[] {
  return [
    makeProvider('Claude main', 'anthropic', 'claude-sonnet-5-5'),
    makeProvider('Local qwen', 'local', 'qwen3', { base_url: 'http://localhost:11434/v1' }),
  ]
}

let seq = 0
let notificationSeq = 0
export function makeNotification(kind: string, params: Record<string, unknown>, extra: Partial<AppNotification> = {}): AppNotification {
  notificationSeq += 1
  return {
    id: `n${notificationSeq}`,
    kind,
    params,
    link: null,
    created_at: new Date(Date.UTC(2026, 10, 20, 12, 0, 0) + notificationSeq * 1000).toISOString(),
    read_at: null,
    ...extra,
  }
}
export function makeNote(title: string, nodeId: string | null = null, extra: Partial<Note> = {}): Note {
  seq += 1
  return {
    id: `note-${seq}`,
    title,
    original_name: `${title}.html`,
    size_bytes: 100,
    node_id: nodeId,
    node_missing: false,
    category: null,
    source: 'import',
    archived_at: null,
    created_at: '2026-11-06T00:00:00Z',
    updated_at: '2026-11-06T00:00:00Z',
    ...extra,
  }
}

/** An area of a fake field: its topics are the roadmap served under `#/roadmap/<slug>`. */
export interface FakeArea {
  slug: string
  title: string
  description: string | null
  order: number
  topics: TopicInput[]
}

/** A learning field of the fake API; `mine: false` is another user's published field (read only). */
export interface FakeField {
  id: string
  title: string
  order: number
  published: boolean
  mine: boolean
  areas: FakeArea[]
}

let fieldSeq = 0

export function makeField(title: string, areas: Partial<FakeArea>[] = [], extra: Partial<FakeField> = {}): FakeField {
  fieldSeq += 1
  return {
    id: `field-${fieldSeq}`,
    title,
    order: fieldSeq,
    published: false,
    mine: true,
    areas: areas.map((a, i) => ({
      slug: a.slug ?? `area-${fieldSeq}-${i}`,
      title: a.title ?? a.slug ?? `Area ${i + 1}`,
      description: a.description ?? null,
      order: a.order ?? i,
      topics: a.topics ?? [],
    })),
    ...extra,
  }
}

/** A question of a fake bank, with the answer the fake keeps to itself until a test is submitted. */
export interface FakeQuestion {
  id: string
  number: number
  topic: string
  text: string
  options: string[]
  /** 1-based. */
  answer: number
  critical: boolean
  /** The picture is attached and served. */
  hasImage: boolean
  /** The picture file the question names (attached or not); null for no picture. */
  image: string | null
  explanation: string | null
}

export interface FakeBank {
  id: string
  area: string
  title: string
  rules: BankRules
  questions: FakeQuestion[]
}

/** A test of the fake API; `mine: false` belongs to another user (answers 404). */
export interface FakeExam {
  id: string
  bank_id: string
  mine: boolean
  question_ids: string[]
  answers: Record<string, number>
  started_at: string
  deadline: string
  submitted_at: string | null
  score: number | null
  passed: boolean | null
  failed_on_critical: number[]
}

let bankSeq = 0

export const DEFAULT_RULES: BankRules = {
  questions: 4,
  minutes: 20,
  pass_mark: 3,
  critical_fails: true,
  min_critical: 1,
  per_topic: {},
}

/**
 * A bank for an area. Questions are given as partial objects; defaults: topic `t1`, two options,
 * answer 1, not critical, no picture. Numbers follow the order given.
 */
export function makeBank(
  area: string,
  title: string,
  questions: Partial<Omit<FakeQuestion, 'id' | 'number'>>[],
  rules: Partial<BankRules> = {},
): FakeBank {
  bankSeq += 1
  const id = `bank-${bankSeq}`
  return {
    id,
    area,
    title,
    rules: { ...DEFAULT_RULES, ...rules },
    questions: questions.map((q, i) => ({
      id: `${id}-q${i + 1}`,
      number: i + 1,
      topic: q.topic ?? 't1',
      text: q.text ?? `Question text ${i + 1}`,
      options: q.options ?? ['Option A', 'Option B'],
      answer: q.answer ?? 1,
      critical: q.critical ?? false,
      hasImage: q.hasImage ?? false,
      image: q.image ?? (q.hasImage ? `q${i + 1}.png` : null),
      explanation: q.explanation ?? null,
    })),
  }
}

export interface FakeState {
  /** The user's notifications (GET /api/notifications pages them 20 at a time, newest first). */
  notifications: AppNotification[]
  /** Learning fields (the IT field is virtual and always first in GET /api/fields). */
  fields: FakeField[]
  /** Question banks (practice-exams); a bank of an area the user cannot see answers 404. */
  banks: FakeBank[]
  /** Question id -> the user's practice record. */
  practice: Record<string, { last_correct: boolean; times_wrong: number; last_choice?: number }>
  /** Question ids the user bookmarked. */
  bookmarks: Set<string>
  exams: FakeExam[]
  /** The file names of each POST /api/areas/{slug}/banks, in order. */
  bankImports: string[]
  /** The file names of each POST /api/banks/{id}/images, in order. */
  pictureRequests: string[][]
  notes: Note[]
  /** Stored chats, newest activity first; every answered chat request is saved here. */
  chatSessions: ChatSessionDetail[]
  /** Note id -> HTML source; a note without an entry has a page made from its title. */
  sources: Record<string, string>
  importResults?: ImportOutcome[]
  /** The file names of each POST /api/notes/import, in order. */
  importRequests: string[][]
  lessons: Record<string, Lesson>
  /**
   * Answers POST /api/lessons/extract-file for the uploaded file: the extracted text, or a status and
   * detail for a refusal. Default: a file named *.pdf gives "Text of <name>", *.html or *.htm gives
   * Markdown for an HTML page (pages null), any other a 422.
   */
  extractFile: (
    file: File,
  ) => ExtractedFile | { status: number; detail: string } | Promise<ExtractedFile | { status: number; detail: string }>
  /** Answers GET /api/search?q=; the default finds nothing. Tests set it to return groups. */
  search: (q: string) => SearchResult
  types: ProviderTypeInfo[]
  providers: ProviderOut[]
  /** Agent id -> assigned provider ids. */
  assignments: Record<string, { primary: string | null; fallback: string | null }>
  /** Domain id -> the saved extra instructions and tools of the area (null tools = every tool). */
  areaAgents: Record<string, { instructions: string; tools: string[] | null }>
  /** Agent id -> Internet search switch. */
  webSearch: Record<string, boolean>
  /** Agent id -> tools removed from it (GET/PUT /api/agents/{id}/tools); the rest of its own tools are attached. */
  removedTools: Record<string, string[]>
  /**
   * The admin's shared setup as a member without a configuration of their own sees it
   * (spec: shared-providers). `state.providers` stays the asking user's own list.
   */
  shared: FakeShared
  /** What Test Connection answers. */
  test: () => Omit<TestResult, 'tested_at' | 'model'> | Promise<Omit<TestResult, 'tested_at' | 'model'>>
  models: string[] | { status: number; detail: string }
  /**
   * Answers POST /api/agent/chat; return a reply (provider and fallback_used default to the
   * resolved provider and false), or a status and detail for an error.
   */
  chat: (
    body: ChatRequest,
    resolved: ProviderOut | null,
  ) => (Partial<ChatReply> & { reply: string }) | { status: number; detail: string }
  calls: { method: string; url: string; body?: unknown }[]
  /** The request headers of each call, in the same order as `calls`. */
  headers: Record<string, string>[]
  /**
   * An outage: `server` makes every request fail with a network error; `proxy` makes every request
   * answer a plain-text 500 (the dev proxy with no backend behind it); `database` makes the health
   * check answer 503 (reason database) and every other request 500. null (the default) is healthy.
   */
  down: null | 'server' | 'proxy' | 'database'
  /** Node id -> its references (synthetic test links), in API order; a node without an entry has none. */
  resources: Record<string, ResourceItem[]>
  /** The sync time of every node with references. */
  resourcesSyncedAt: string
  /** Domains with a resource mapping; the sync routes answer 404 for the others. Default: frontend. */
  resourceMappings: string[]
  /** Domain -> its sync job; a domain without an entry is idle. */
  syncJobs: Record<string, ResourceSyncStatus>
  /**
   * How a started sync ends, once its status has been read `syncPolls` times while running: it stores
   * these links (replacing the domain's) and is done, or it fails with this error and keeps the old links.
   */
  syncOutcome: { links: Record<string, ResourceItem[]> } | { error: string }
  syncPolls: number
  /** Stored news items (synthetic), in any order; the list answers them newest first. */
  news: NewsItem[]
  /** What GET /api/journal answers. */
  journal: Journal
  /** The review topics; POST /api/review/{node} moves one to upcoming, due after its next interval. */
  review: ReviewList
  /** The configured news sources, in configuration order. */
  newsSources: { id: string; name: string; homepage: string }[]
  newsLastRefreshAt: string | null
  /** What GET /api/news says about staleness; a finished refresh sets it to false. */
  newsStale: boolean
  /**
   * The Knowledge Hub connector (GET /api/kh and the connect, poll and disconnect routes).
   * `outcome` is what the next poll answers while a sign-in is pending; set it to finish, refuse or expire it.
   */
  kh: FakeKh
  /** The GitHub token store (GET/PUT/DELETE /api/github); `refuse` makes the next PUTs answer that error. */
  github: { saved: boolean; hint: string | null; refuse: { status: number; detail: string } | null }
  /** The refresh job (idle until one is started). */
  newsJob: NewsRefreshStatus
  /**
   * How a started refresh ends, once its status has been read `newsRefreshPolls` times while running:
   * it stores these items (once per URL), and every source named in `failures` fails with that reason.
   */
  newsRefreshOutcome: { items: NewsItem[]; failures?: Record<string, string> }
  newsRefreshPolls: number
  /** The login model; by default no session is required, so the app shows as before. */
  auth: FakeAuth
  /** The sign-in setup: what is saved in the app, what the environment sets, and the public address. */
  signIn: FakeSignIn
  /** Backup, restore and sync. */
  data: FakeData
  /** The admin's Users page and the invitation links. */
  admin: FakeAdmin
}

export interface FakeAdmin {
  users: AdminUser[]
  invitations: Invitation[]
  /** Invitation token -> email, for the invitation page; each works once. */
  inviteTokens: Record<string, string>
  /** When set, POST /api/admin/invitations answers 409 with this detail. */
  inviteConflict: string | null
  /** When set, creating an invitation also answers this invite_url (a server without SMTP). */
  inviteUrl: string | null
}

export interface FakeSignIn {
  publicUrl: string
  app: Record<OAuthProvider, { client_id: string; secret: string } | null>
  env: Record<OAuthProvider, { client_id: string } | null>
  /** When set, saving answers 422 with this detail. */
  saveError: string | null
}

export interface FakeData {
  /** The sync key active on this (target) server; its value is shown once at creation. */
  syncKey: { key: string; expires_at: string } | null
  /** What a restore or a sync answers: the result, or a status and detail for a refusal. */
  restore: RestoreResult | { status: number; detail: string }
  sync: RestoreResult | { status: number; detail: string }
  /** Restore uploads started by POST /api/data/restore/upload, and the sizes of the parts each received. */
  restoreUploads: { id: string; parts: number[] }[]
  /** Bodies of the finish calls (parts, sha256, confirm). */
  restoreFinishes: { parts: number; sha256: string; confirm: string }[]
  /** A part index that answers this refusal once (the next try of it goes through). */
  restoreFailPart: { index: number; status: number; detail: string } | null
}

export interface FakeShared {
  /** The admin's shared configurations (only active, non-Claude-Code ones can be used). */
  rows: ProviderOut[]
  /** Agent id -> the shared row the admin assigned (the first usable row otherwise). */
  primary: Record<string, string>
  /** Agent id -> the admin's Internet search switch. */
  webSearch: Record<string, boolean>
  /** Requests used today and the server's daily limit. */
  used: number
  limit: number
  resetsAt: string
  /** The user ran on a shared configuration in the last 30 days. */
  recentlyUsed: boolean
}

export interface FakeOwner {
  /** Defaults to admin. */
  role?: Role
  email: string
  password: string | null
  display_name: string | null
  email_verified: boolean
  avatar_url: string | null
  bio?: string | null
  /** The chosen IANA time zone; null = none chosen yet (the dialog asks). Undefined = 'UTC', so tests see no dialog. */
  timezone?: string | null
  /** Linked sign-in providers (default none). */
  linked?: string[]
  preferences?: Preferences
}

export interface FakeSession {
  id: string
  user_agent: string | null
  ip: string | null
  current: boolean
}

export interface FakeAuthToken {
  purpose: 'reset_password' | 'magic_link' | 'verify_email' | 'email_change'
  token: string
  used: boolean
}

export interface FakeAuth {
  /** GET /api/auth/status `auth_required`: with true, every app route answers 401 without a session. */
  required: boolean
  owner: FakeOwner | null
  /** This browser has a valid session cookie. */
  signedIn: boolean
  providers: { github: boolean; google: boolean }
  mail: 'smtp' | 'outbox'
  /** GET /api/auth/status `max_upload_bytes`; undefined leaves the field out (an older server). */
  maxUploadBytes?: number
  /** Tokens "emailed" so far (and ones a test seeds); each works once. */
  tokens: FakeAuthToken[]
  /** When set, every auth POST answers 429 with this detail. */
  limited: string | null
  /** When set, PUT /api/auth/timezone answers 422 with this detail. */
  timezoneError?: string
  /** When set, POST /api/auth/avatar answers this status and detail. */
  avatarError?: { status: number; detail: string }
  /** Addresses another account uses: confirming a change to one answers 409. */
  takenEmails?: string[]
  /** The address of the last POST /api/auth/email request (the link's target). */
  pendingEmail?: string
  /** GET /api/auth/sessions; two browsers (the first is this one) until a test sets its own. */
  sessions?: FakeSession[]
}

/** The state behind the fake /api/kh routes. */
export interface FakeKh {
  available: boolean
  status: 'disconnected' | 'pending' | 'connected'
  email: string | null
  /** The KH account a finished sign-in links. */
  accountEmail: string
  pending: KhPending | null
  /** What polls answer while pending. */
  outcome: 'pending' | 'connected' | 'expired' | 'denied'
  reason: string | null
  /** The interval (seconds) the fake identity service asks for. */
  interval: number
  /** Number of POST /api/kh/connect/poll calls. */
  polls: number
  /** When set, POST /api/kh/connect answers this status with a detail. */
  connectError: { status: number; detail: string } | null
}

/** The Owner a signed-in test starts with. */
export const OWNER: FakeOwner = {
  email: 'me@example.test',
  password: 'correct horse battery',
  display_name: 'Ada Lovelace',
  email_verified: true,
  avatar_url: null,
  timezone: 'UTC',
}

/** Makes the fake API require a session; `signedIn` says whether this browser has one. */
export function requireLogin(state: FakeState, options: { signedIn?: boolean; owner?: FakeOwner | null } = {}) {
  state.auth.required = true
  state.auth.owner = options.owner === undefined ? { ...OWNER } : options.owner
  state.auth.signedIn = options.signedIn ?? false
}

export const NEWS_SOURCES = [
  { id: 'openai-news', name: 'OpenAI News', homepage: 'https://openai.example.test/news' },
  { id: 'mit-news', name: 'MIT News', homepage: 'https://mit.example.test/news' },
]

let newsSeq = 0
/** A synthetic news item (never real feed data). */
export function makeNewsItem(title: string, source: string, publishedAt: Date | string, summary = ''): NewsItem {
  newsSeq += 1
  return {
    id: `news-${newsSeq}`,
    source,
    source_name: NEWS_SOURCES.find((s) => s.id === source)?.name ?? source,
    title,
    url: `https://${source}.example.test/item/${newsSeq}`,
    published_at: typeof publishedAt === 'string' ? publishedAt : publishedAt.toISOString(),
    summary,
  }
}

let resourceSeq = 0
/** A synthetic reference link (never real roadmap.sh data). */
export function makeResource(title: string, type: string, url?: string): ResourceItem {
  resourceSeq += 1
  return {
    url: url ?? `https://example.test/${type}/${resourceSeq}`,
    title,
    type,
    source_ref: `frontend/synthetic-${resourceSeq}`,
  }
}

const idleJob = (domain: string): ResourceSyncStatus => ({
  domain,
  state: 'idle',
  commit: null,
  nodes: null,
  links: null,
  error: null,
  started_at: null,
  finished_at: null,
})

const respond = (body: unknown, status = 200) =>
  Promise.resolve(
    new Response(status === 204 ? null : JSON.stringify(body), {
      status,
      headers: { 'Content-Type': 'application/json' },
    }),
  )

const ref = (p: ProviderOut | undefined, sharedMode = false): ProviderRef | null =>
  p
    ? {
        id: p.id,
        name: p.name,
        provider_type: p.provider_type,
        model_name: p.model_name,
        is_active: p.is_active,
        last_test_status: sharedMode ? null : (p.last_test?.status ?? null),
        shared: sharedMode,
      }
    : null

/** The text of an uploaded file (jsdom's File has no text()). */
const readText = (file: Blob) =>
  new Promise<string>((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result))
    reader.onerror = () => reject(reader.error)
    reader.readAsText(file)
  })

const HEADER_REQUIRED = new Set(['POST', 'PUT', 'PATCH', 'DELETE'])

/** Installs a fetch stub that behaves like the backend API over in-memory state. */
export function installFakeApi(notes: Note[] = [], importResults?: ImportOutcome[]): FakeState {
  providerSeq = 0
  const state: FakeState = {
    notifications: [],
    fields: [],
    banks: [],
    practice: {},
    bookmarks: new Set(),
    exams: [],
    bankImports: [],
    pictureRequests: [],
    notes: [...notes],
    chatSessions: [],
    sources: {},
    importResults,
    importRequests: [],
    lessons: {},
    extractFile: (file) => {
      const name = file.name.toLowerCase()
      if (name.endsWith('.html') || name.endsWith('.htm')) {
        return {
          markdown: '# Kafka\n\nA log of events.\n\n- topics\n- partitions\n\n| a | b |\n| --- | --- |\n| 1 | 2 |',
          pages: null,
          truncated: false,
          warning: null,
        }
      }
      return name.endsWith('.pdf')
        ? { markdown: `Text of ${file.name}`, pages: 1, truncated: false, warning: null }
        : { status: 422, detail: 'the file is not a PDF' }
    },
    search: (q) => ({ query: q, topics: [], lessons: [], notes: [] }),
    types: TYPES,
    providers: [],
    assignments: {},
    webSearch: {},
    removedTools: {},
    shared: { rows: [], primary: {}, webSearch: {}, used: 0, limit: 10, resetsAt: '2026-11-20T00:00:00Z', recentlyUsed: false },
    areaAgents: {},
    test: () => ({ status: 'ok', ok: true, message: 'The model answered: OK', latency_ms: 420 }),
    models: ['gpt-5.5', 'gpt-5.5-mini'],
    chat: () => ({ reply: 'ok', steps: [], changed_lessons: [], stopped: false }),
    calls: [],
    headers: [],
    down: null,
    resources: {},
    resourcesSyncedAt: '2026-11-08T09:30:00Z',
    resourceMappings: ['frontend'],
    syncJobs: {},
    syncOutcome: { links: {} },
    syncPolls: 1,
    news: [],
    journal: { timezone: 'UTC', days: [], current_streak: 0, longest_streak: 0 },
    review: { due: [], upcoming: [] },
    newsSources: NEWS_SOURCES,
    newsLastRefreshAt: '2026-11-08T09:00:00Z',
    newsStale: false,
    kh: {
      available: true,
      status: 'disconnected',
      email: null,
      accountEmail: 'ada@kh.example.test',
      pending: null,
      outcome: 'pending',
      reason: null,
      interval: 5,
      polls: 0,
      connectError: null,
    },
    github: { saved: false, hint: null, refuse: null },
    newsJob: { state: 'idle', started_at: null, finished_at: null, error: null, sources: [] },
    newsRefreshOutcome: { items: [] },
    newsRefreshPolls: 1,
    auth: {
      required: false,
      owner: null,
      signedIn: false,
      providers: { github: false, google: false },
      mail: 'smtp',
      tokens: [],
      limited: null,
    },
    signIn: {
      publicUrl: 'https://hub.example.com',
      app: { github: null, google: null },
      env: { github: null, google: null },
      saveError: null,
    },
    admin: { users: [], invitations: [], inviteTokens: {}, inviteConflict: null, inviteUrl: null },
    data: {
      syncKey: null,
      restore: { counts: { notes: 2, files: 2, lessons: 1, providers: 1 }, providers_needing_key: [] },
      sync: { counts: { notes: 2, files: 2, lessons: 1, providers: 1 }, providers_needing_key: [] },
      restoreUploads: [],
      restoreFinishes: [],
      restoreFailPart: null,
    },
  }
  const signInOut = () => {
    const one = (name: OAuthProvider) => {
      const app = state.signIn.app[name]
      const env = state.signIn.env[name]
      state.auth.providers[name] = !!(app || env)
      return {
        client_id: app?.client_id ?? env?.client_id ?? null,
        secret_hint: app ? `••••${app.secret.slice(-4)}` : env ? '••••env!' : null,
        source: app ? 'app' : env ? 'env' : null,
        callback_url: `${state.signIn.publicUrl}/api/auth/oauth/${name}/callback`,
      }
    }
    return { public_url: state.signIn.publicUrl, providers: { github: one('github'), google: one('google') } }
  }
  let tokenSeq = 0
  const me = (owner: FakeOwner) => ({
    id: 'u1',
    role: owner.role ?? 'admin',
    email: owner.email,
    email_verified: owner.email_verified,
    display_name: owner.display_name,
    bio: owner.bio ?? null,
    avatar_url: owner.avatar_url,
    has_password: owner.password !== null,
    linked: owner.linked ?? [],
    preferences: owner.preferences ?? { answer_language: 'auto', default_effort: 'medium' },
    timezone: owner.timezone === undefined ? 'UTC' : owner.timezone,
  })
  const issue = (purpose: FakeAuthToken['purpose']) => {
    tokenSeq += 1
    state.auth.tokens.push({ purpose, token: `${purpose}-${tokenSeq}`, used: false })
  }
  const take = (purpose: FakeAuthToken['purpose'], token: string) => {
    const found = state.auth.tokens.find((t) => t.purpose === purpose && t.token === token && !t.used)
    if (found) found.used = true
    return found
  }
  const INVALID_LINK = 'This link is invalid or has expired. Ask for a new one.'
  /** Answers /api/auth/...; null for an unknown auth route. */
  const authRoute = (url: string, method: string, body: Record<string, string> | undefined) => {
    const auth = state.auth
    if (url === '/api/auth/status') {
      return respond({
        auth_required: auth.required,
        has_owner: auth.owner !== null,
        providers: { github: { configured: auth.providers.github }, google: { configured: auth.providers.google } },
        mail: { mode: auth.mail },
        ...(auth.maxUploadBytes === undefined ? {} : { max_upload_bytes: auth.maxUploadBytes }),
      })
    }
    if (url === '/api/auth/me') {
      return auth.signedIn && auth.owner ? respond(me(auth.owner)) : respond({ detail: 'Sign in to continue' }, 401)
    }
    if (url.startsWith('/api/auth/invitation?token=') && method === 'GET') {
      const token = decodeURIComponent(url.split('token=')[1] ?? '')
      const invited = state.admin.inviteTokens[token]
      return invited
        ? respond({ email: invited, expires_at: '2026-11-17T09:00:00Z' })
        : respond({ detail: 'This invitation has expired or was already used.' }, 404)
    }
    if (url === '/api/auth/timezone' && method === 'PUT') {
      if (!auth.signedIn || !auth.owner) return respond({ detail: 'Sign in to continue' }, 401)
      if (auth.timezoneError) return respond({ detail: auth.timezoneError }, 422)
      auth.owner.timezone = body?.timezone ?? null
      return respond(me(auth.owner))
    }
    if (url === '/api/auth/profile' && method === 'PUT') {
      if (!auth.signedIn || !auth.owner) return respond({ detail: 'Sign in to continue' }, 401)
      const name = (body?.display_name ?? '').trim()
      if (name.length < 1 || name.length > 80) return respond({ detail: 'Use 1 to 80 characters for the name.' }, 422)
      auth.owner.display_name = name
      auth.owner.bio = body?.bio ?? null
      return respond(me(auth.owner))
    }
    if (url === '/api/auth/avatar' && (method === 'POST' || method === 'DELETE')) {
      if (!auth.signedIn || !auth.owner) return respond({ detail: 'Sign in to continue' }, 401)
      if (method === 'POST' && auth.avatarError) return respond({ detail: auth.avatarError.detail }, auth.avatarError.status)
      auth.owner.avatar_url = method === 'POST' ? '/api/auth/avatar/u1?v=1' : null
      return respond(me(auth.owner))
    }
    if (url === '/api/auth/account' && method === 'DELETE') {
      if (!auth.signedIn || !auth.owner) return respond({ detail: 'Sign in to continue' }, 401)
      if (auth.owner.role !== 'member' || body?.confirm_email !== auth.owner.email) {
        return respond({ detail: 'Type your email to confirm.' }, 422)
      }
      auth.owner = null
      auth.signedIn = false
      return respond(null, 204)
    }
    const signedOut = !auth.signedIn || !auth.owner
    if (url === '/api/auth/preferences' && method === 'PUT') {
      if (signedOut || !auth.owner) return respond({ detail: 'Sign in to continue' }, 401)
      auth.owner.preferences = body as unknown as Preferences
      return respond(me(auth.owner))
    }
    if (url === '/api/auth/sessions' && method === 'GET') {
      if (signedOut) return respond({ detail: 'Sign in to continue' }, 401)
      auth.sessions ??= [
        { id: 's1', user_agent: 'Edge on Windows', ip: '10.0.0.1', current: true },
        { id: 's2', user_agent: 'Safari on iPhone', ip: '10.0.0.2', current: false },
      ]
      return respond(
        auth.sessions.map((x) => ({
          ...x,
          created_at: '2026-11-20T09:00:00Z',
          last_seen_at: '2026-11-21T09:00:00Z',
          expires_at: '2026-12-20T09:00:00Z',
        })),
      )
    }
    const sessionOne = url.match(/^\/api\/auth\/sessions\/([\w-]+)$/)
    if (sessionOne && method === 'DELETE') {
      if (signedOut) return respond({ detail: 'Sign in to continue' }, 401)
      auth.sessions = (auth.sessions ?? []).filter((x) => x.id !== sessionOne[1] || x.current)
      return respond(null, 204)
    }
    const identityOne = url.match(/^\/api\/auth\/identities\/(github|google)$/)
    if (identityOne && method === 'DELETE') {
      if (signedOut || !auth.owner) return respond({ detail: 'Sign in to continue' }, 401)
      const linked = auth.owner.linked ?? []
      if (auth.owner.password === null && linked.length <= 1) {
        return respond({ detail: 'Add another sign-in method before removing this one.' }, 422)
      }
      auth.owner.linked = linked.filter((p) => p !== identityOne[1])
      return respond(me(auth.owner))
    }
    if (method !== 'POST') return null
    if (url === '/api/auth/sessions/logout-others') {
      if (signedOut) return respond({ detail: 'Sign in to continue' }, 401)
      const before = auth.sessions?.length ?? 0
      auth.sessions = (auth.sessions ?? []).filter((x) => x.current)
      return respond({ revoked: Math.max(0, before - auth.sessions.length) })
    }
    if (url === '/api/auth/password') {
      if (signedOut || !auth.owner) return respond({ detail: 'Sign in to continue' }, 401)
      if (auth.owner.password !== null && body?.current !== auth.owner.password) {
        return respond({ detail: 'The current password is not right.' }, 400)
      }
      if ((body?.new ?? '').length < 10) return respond({ detail: 'Use at least 10 characters for the password.' }, 400)
      auth.owner.password = body?.new ?? null
      return respond(null, 204)
    }
    if (auth.limited) return respond({ detail: auth.limited }, 429)
    const email = (body?.email ?? '').trim().toLowerCase()
    switch (url) {
      case '/api/auth/signup': {
        // Open sign-up: the first account is the admin, a later one a member (one signed-in user here).
        if (auth.owner?.email === email) return respond({ detail: 'An account with this email already exists' }, 409)
        if ((body?.password ?? '').length < 10) {
          return respond({ detail: 'Use at least 10 characters for the password.' }, 400)
        }
        const role: Role = auth.owner ? 'member' : 'admin'
        auth.owner = {
          email,
          password: body?.password ?? '',
          display_name: body?.display_name ?? null,
          email_verified: false,
          avatar_url: null,
          role,
        }
        auth.signedIn = true
        issue('verify_email')
        return respond(me(auth.owner), 201)
      }
      case '/api/auth/login':
        if (!auth.owner || auth.owner.email !== email || auth.owner.password !== body?.password) {
          return respond({ detail: 'Wrong email or password' }, 401)
        }
        auth.signedIn = true
        return respond(me(auth.owner))
      case '/api/auth/invitation/accept': {
        const invited = state.admin.inviteTokens[body?.token ?? '']
        if (!invited) return respond({ detail: 'This invitation has expired or was already used.' }, 404)
        if ((body?.password ?? '').length < 10) {
          return respond({ detail: 'Use at least 10 characters for the password.' }, 400)
        }
        delete state.admin.inviteTokens[body?.token ?? '']
        state.admin.invitations = state.admin.invitations.filter((i) => i.email !== invited)
        auth.owner = {
          role: 'member',
          email: invited,
          password: body?.password ?? '',
          display_name: body?.display_name ?? null,
          email_verified: true,
          avatar_url: null,
        }
        auth.signedIn = true
        return respond(me(auth.owner), 201)
      }
      case '/api/auth/logout':
        auth.signedIn = false
        return respond(null, 204)
      case '/api/auth/forgot':
        if (auth.owner?.email === email) issue('reset_password')
        return respond({ message: 'If that email belongs to the owner, a reset link is on its way.' })
      case '/api/auth/magic':
        if (auth.owner?.email === email && auth.owner.email_verified) issue('magic_link')
        return respond({ message: 'If that email belongs to the owner, a sign-in link is on its way.' })
      case '/api/auth/reset': {
        if ((body?.password ?? '').length < 10) {
          return respond({ detail: 'Use at least 10 characters for the password.' }, 400)
        }
        if (!auth.owner || !take('reset_password', body?.token ?? '')) return respond({ detail: INVALID_LINK }, 400)
        auth.owner.password = body?.password ?? ''
        auth.owner.email_verified = true
        auth.signedIn = true
        return respond(me(auth.owner))
      }
      case '/api/auth/magic/consume':
        if (!auth.owner || !take('magic_link', body?.token ?? '')) return respond({ detail: INVALID_LINK }, 400)
        auth.signedIn = true
        return respond(me(auth.owner))
      case '/api/auth/verify':
        if (!auth.owner || !take('verify_email', body?.token ?? '')) return respond({ detail: INVALID_LINK }, 400)
        auth.owner.email_verified = true
        return respond({ email_verified: true })
      case '/api/auth/email':
        if (!auth.signedIn || !auth.owner) return respond({ detail: 'Sign in to continue' }, 401)
        auth.pendingEmail = email
        issue('email_change')
        return respond({ message: 'A confirmation link is on its way to the new address.' })
      case '/api/auth/email/confirm':
        if (!auth.owner || !take('email_change', body?.token ?? '')) return respond({ detail: INVALID_LINK }, 400)
        if (auth.takenEmails?.includes(auth.pendingEmail ?? '')) {
          return respond({ detail: 'That email is already used by another account.' }, 409)
        }
        auth.owner.email = auth.pendingEmail ?? auth.owner.email
        auth.owner.email_verified = true
        return respond(me(auth.owner))
      case '/api/auth/verify/resend':
        if (!auth.signedIn || !auth.owner) return respond({ detail: 'Sign in to continue' }, 401)
        if (auth.owner.email_verified) return respond({ message: 'Your email is verified already.' })
        issue('verify_email')
        return respond({ message: 'A verification link is on its way.' })
    }
    return null
  }
  let newsPollsLeft = 0
  const finishNewsRefresh = () => {
    const failures = state.newsRefreshOutcome.failures ?? {}
    const known = new Set(state.news.map((n) => n.url))
    const added: Record<string, number> = {}
    for (const item of state.newsRefreshOutcome.items) {
      if (failures[item.source] || known.has(item.url)) continue
      known.add(item.url)
      state.news.push(item)
      added[item.source] = (added[item.source] ?? 0) + 1
    }
    const sources = state.newsSources.map((src) =>
      failures[src.id]
        ? { id: src.id, name: src.name, ok: false, items: null, error: failures[src.id] }
        : { id: src.id, name: src.name, ok: true, items: added[src.id] ?? 0, error: null },
    )
    const allFailed = sources.length > 0 && sources.every((src) => !src.ok)
    state.newsJob = {
      ...state.newsJob,
      state: allFailed ? 'failed' : 'done',
      finished_at: '2026-11-08T10:01:00Z',
      error: allFailed ? 'every source failed' : null,
      sources,
    }
    state.newsLastRefreshAt = new Date().toISOString()
    state.newsStale = false
  }
  /** Domain -> status reads left before a running sync ends. */
  const pollsLeft: Record<string, number> = {}
  const finishSync = (domain: string) => {
    const job = state.syncJobs[domain]
    const outcome = state.syncOutcome
    if ('error' in outcome) {
      state.syncJobs[domain] = { ...job, state: 'failed', error: outcome.error, finished_at: '2026-11-08T09:31:00Z' }
      return
    }
    for (const id of Object.keys(state.resources)) if (id.startsWith(`${domain}/`)) delete state.resources[id]
    Object.assign(state.resources, outcome.links)
    const links = Object.values(outcome.links).reduce((n, items) => n + items.length, 0)
    state.syncJobs[domain] = {
      ...job,
      state: 'done',
      nodes: Object.keys(outcome.links).length,
      links,
      finished_at: '2026-11-08T09:31:00Z',
    }
  }
  // Catalog order: Frontend, Backend, DevOps, QA, Data Engineer, AI Engineer.
  const roadmaps: Record<string, Roadmap> = {
    frontend,
    backend,
    devops,
    qa,
    'data-engineer': dataEngineer,
    'ai-engineer': aiEngineer,
  }
  const descriptions: Record<string, string | null> = {
    frontend: 'Interfaces in the browser.',
    backend: 'Server-side code.',
    devops: null,
    qa: 'Testing and quality.',
    'data-engineer': 'Data pipelines.',
    'ai-engineer': 'Building with LLMs and agents.',
  }

  const KEBAB = /^[a-z0-9]+(-[a-z0-9]+)*$/
  const customRoadmap = (slug: string): Roadmap | undefined => {
    for (const f of state.fields) {
      const a = f.areas.find((x) => x.slug === slug)
      if (a) {
        return {
          id: a.slug,
          title: a.title,
          nodes: a.topics.map((t, i) => ({
            id: t.slug,
            full_id: `${a.slug}/${t.slug}`,
            title: t.title,
            description: t.description ?? null,
            parent: t.parent ?? null,
            order: i,
          })),
        }
      }
    }
    return undefined
  }
  const roadmapOf = (id: string): Roadmap | undefined => roadmaps[id] ?? customRoadmap(id)
  const visibleFields = () =>
    state.fields.filter((f) => f.mine || f.published).sort((a, b) => a.order - b.order)
  const summaryOf = (r: Roadmap, description: string | null, field: FakeField | null) => {
    const linked = new Set(state.notes.filter((n) => !n.archived_at).map((n) => n.node_id))
    return {
      id: r.id,
      title: r.title,
      description,
      node_count: r.nodes.length,
      learned_nodes: r.nodes.filter((n) => linked.has(n.full_id)).length,
      field_id: field ? field.id : null,
      field_title: field ? field.title : 'IT',
      editable: field ? field.mine : false,
    }
  }
  const builtinSummaries = () => Object.values(roadmaps).map((r) => summaryOf(r, descriptions[r.id], null))
  const areaSummaries = (f: FakeField) =>
    [...f.areas]
      .sort((a, b) => a.order - b.order)
      .map((a) => summaryOf(customRoadmap(a.slug)!, a.description, f))
  const fieldOut = (f: FakeField) => ({
    id: f.id,
    title: f.title,
    order: f.order,
    published: f.published,
    editable: f.mine,
    areas: areaSummaries(f),
  })
  const slugTaken = (slug: string) => !!roadmaps[slug] || state.fields.some((f) => f.areas.some((a) => a.slug === slug))
  const titleProblem = (title: unknown) =>
    typeof title === 'string' && title.trim().length >= 1 && title.trim().length <= 60
      ? null
      : [{ msg: 'Value error, the title must have 1 to 60 characters', field: 'title' }]

  const find = (id: string | null | undefined) => state.providers.find((p) => p.id === id)
  const usableShared = () => state.shared.rows.filter((p) => p.shared && p.is_active && p.provider_type !== 'claude-code')
  /** own: an active configuration of the user's own; shared: the admin's; none: neither. */
  const mode = (): 'own' | 'shared' | 'none' =>
    state.providers.some((p) => p.is_active) ? 'own' : usableShared().length > 0 ? 'shared' : 'none'
  const effective = (agentId: string): { provider?: ProviderOut; reason: AgentOut['effective_reason'] } => {
    if (mode() === 'shared') {
      const rows = usableShared()
      const chosen = rows.find((p) => p.id === (state.shared.primary[agentId] ?? state.shared.primary.assistant))
      return { provider: chosen ?? rows[0], reason: 'shared' }
    }
    // Like the backend: an agent without any assignment of its own uses the assistant's.
    const own = state.assignments[agentId]
    const hasOwn = !!(own?.primary || own?.fallback)
    const inherited = !hasOwn && agentId !== 'assistant'
    const primary = find((inherited ? state.assignments.assistant : own)?.primary)
    if (primary?.is_active) return { provider: primary, reason: inherited ? 'assistant' : 'primary' }
    const first = state.providers.find((p) => p.is_active)
    return first ? { provider: first, reason: 'default' } : { reason: 'none' }
  }
  const areaAgentOut = (domain: string) => {
    const d = [...builtinSummaries(), ...visibleFields().flatMap(areaSummaries)].find((x) => x.id === domain)
    if (!d) return undefined
    const saved = state.areaAgents[domain]
    return {
      domain_id: d.id,
      title: d.title,
      field_title: d.field_id ? d.field_title : null,
      editable: d.editable,
      instructions: saved?.instructions ?? '',
      tools: saved ? saved.tools : null,
    }
  }
  const agentOut = (def: (typeof AGENT_DEFS)[number]): AgentOut => {
    const eff = effective(def.id)
    if (eff.reason === 'shared') {
      return {
        ...def,
        primary: null,
        fallback: null,
        effective: ref(eff.provider, true),
        effective_reason: 'shared',
        web_search: state.shared.webSearch[def.id] ?? state.shared.webSearch.assistant ?? false,
      }
    }
    return {
      ...def,
      primary: ref(find(state.assignments[def.id]?.primary)),
      fallback: ref(find(state.assignments[def.id]?.fallback)),
      effective: ref(eff.provider),
      effective_reason: eff.reason,
      web_search: state.webSearch[def.id] ?? false,
    }
  }
  const withUse = (p: ProviderOut): ProviderOut => ({
    ...p,
    used_by: AGENT_DEFS.flatMap((def) => {
      const a = state.assignments[def.id]
      const uses: ProviderOut['used_by'] = []
      if (a?.primary === p.id) uses.push({ agent_id: def.id, agent_name: def.name, role: 'primary' })
      if (a?.fallback === p.id) uses.push({ agent_id: def.id, agent_name: def.name, role: 'fallback' })
      return uses
    }),
  })
  const validate = (body: ProviderIn, selfId?: string) => {
    const errors: { field: string; msg: string }[] = []
    const info = TYPES.find((t) => t.type === body.provider_type)
    if (!body.name?.trim()) errors.push({ field: 'name', msg: 'Name is required' })
    if (!body.model_name?.trim()) errors.push({ field: 'model_name', msg: 'Model is required' })
    const stored = find(selfId)
    if (info?.needs_key && !body.api_key && !stored?.has_key) errors.push({ field: 'api_key', msg: 'An API key is required' })
    if (body.provider_type === 'claude-code') {
      if (body.api_key && !body.api_key.startsWith('sk-ant-oat')) {
        errors.push({ field: 'api_key', msg: 'only a Claude setup token can be used here' })
      }
      if (body.base_url) errors.push({ field: 'base_url', msg: 'A base URL cannot be set for this provider type' })
      return errors
    }
    if (info?.needs_base_url && !body.base_url) errors.push({ field: 'base_url', msg: 'A base URL is required' })
    if (body.provider_type !== 'local' && body.base_url && !/^https:\/\//.test(body.base_url)) {
      errors.push({ field: 'base_url', msg: 'Private and link-local addresses are only allowed for Local' })
    }
    const t = body.config?.temperature
    if (t !== undefined && (t < 0 || t > 2)) errors.push({ field: 'temperature', msg: 'Temperature must be between 0 and 2' })
    for (const key of Object.keys(body.config ?? {})) {
      const basic = ['temperature', 'max_tokens', 'top_p', 'timeout', 'context_window', 'extra']
      if (!basic.includes(key) && !info?.params.includes(key)) {
        errors.push({ field: key, msg: `${key} is not supported by ${info?.label}` })
      }
    }
    return errors
  }

  vi.stubGlobal(
    'fetch',
    vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input)
      const method = init?.method ?? 'GET'
      const body = typeof init?.body === 'string' ? JSON.parse(init.body) : undefined
      const headers = (init?.headers ?? {}) as Record<string, string>
      state.calls.push({ method, url, body })
      state.headers.push(headers)
      if (state.down === 'server') throw new TypeError('Failed to fetch')
      if (state.down === 'proxy') return new Response('Proxy error', { status: 500 })
      if (url === '/api/health') {
        return state.down === 'database'
          ? respond({ status: 'unavailable', reason: 'database' }, 503)
          : respond({ status: 'ok' })
      }
      if (state.down === 'database') return respond({ detail: 'Internal Server Error' }, 500)
      if (url.startsWith('/api/auth/')) {
        const answer = authRoute(url, method, body as Record<string, string> | undefined)
        if (answer) return answer
      } else if (state.auth.required && !state.auth.signedIn) {
        return respond({ detail: 'Sign in to continue' }, 401)
      }
      if (HEADER_REQUIRED.has(method) && headers['X-LearningHub'] !== '1') {
        return respond({ detail: 'missing X-LearningHub header' }, 403)
      }

      if (url.startsWith('/api/notifications')) {
        const unread = state.notifications.filter((n) => !n.read_at)
        const now = new Date().toISOString()
        if (url === '/api/notifications/unread-count') return respond({ count: unread.length })
        if (url === '/api/notifications/read-all' && method === 'POST') {
          unread.forEach((n) => (n.read_at = now))
          return new Response(null, { status: 204 })
        }
        const one = url.match(/^\/api\/notifications\/([^/]+)\/read$/)
        if (one && method === 'POST') {
          const found = state.notifications.find((n) => n.id === one[1])
          if (!found) return respond({ detail: 'Notification not found' }, 404)
          found.read_at ??= now
          return new Response(null, { status: 204 })
        }
        if (method === 'GET') {
          const before = new URL(url, 'http://x').searchParams.get('before')
          const page = [...state.notifications]
            .sort((a, b) => b.created_at.localeCompare(a.created_at))
            .filter((n) => !before || n.created_at < before)
          return respond(page.slice(0, 20))
        }
      }

      if (url.startsWith('/api/admin/')) {
        if (state.auth.owner?.role === 'member') return respond({ detail: 'Only the admin can do this' }, 403)
        const admin = state.admin
        if (url === '/api/admin/users' && method === 'GET') return respond(admin.users)
        if (url === '/api/admin/invitations' && method === 'GET') return respond(admin.invitations)
        if (url === '/api/admin/invitations' && method === 'POST') {
          const address = String(body?.email ?? '').trim().toLowerCase()
          if (admin.inviteConflict || admin.users.some((u) => u.email === address)) {
            return respond({ detail: admin.inviteConflict ?? 'That email already has an account' }, 409)
          }
          const invitation: Invitation = {
            id: `inv-${admin.invitations.length + 1}`,
            email: address,
            created_at: '2026-11-10T09:00:00Z',
            expires_at: '2026-11-17T09:00:00Z',
          }
          admin.invitations = [...admin.invitations.filter((i) => i.email !== address), invitation]
          admin.inviteTokens[`token-${address}`] = address
          return respond(admin.inviteUrl ? { ...invitation, invite_url: admin.inviteUrl } : invitation, 201)
        }
        const invitationMatch = url.match(/^\/api\/admin\/invitations\/([^/]+)$/)
        if (invitationMatch && method === 'DELETE') {
          admin.invitations = admin.invitations.filter((i) => i.id !== invitationMatch[1])
          return respond(null, 204)
        }
        const disabledMatch = url.match(/^\/api\/admin\/users\/([^/]+)\/disabled$/)
        if (disabledMatch && method === 'PUT') {
          const found = admin.users.find((u) => u.id === disabledMatch[1])
          if (!found || found.role === 'admin') return respond({ detail: 'Not allowed' }, 422)
          found.disabled = Boolean(body?.disabled)
          return respond(found)
        }
        const userMatch = url.match(/^\/api\/admin\/users\/([^/]+)$/)
        if (userMatch && method === 'DELETE') {
          const found = admin.users.find((u) => u.id === userMatch[1])
          if (!found || found.role === 'admin') return respond({ detail: 'Not allowed' }, 422)
          if (body?.confirm_email !== found.email) return respond({ detail: 'Type the email to confirm' }, 422)
          admin.users = admin.users.filter((u) => u.id !== found.id)
          return respond(null, 204)
        }
        return respond({ detail: 'Not found' }, 404)
      }

      if (url === '/api/settings/sign-in' && method === 'GET') return respond(signInOut())
      const signInMatch = url.match(/^\/api\/settings\/sign-in\/(github|google)$/)
      if (signInMatch) {
        const name = signInMatch[1] as OAuthProvider
        if (method === 'PUT') {
          if (state.signIn.saveError) return respond({ detail: state.signIn.saveError }, 422)
          const clientId = String(body?.client_id ?? '').trim()
          const kept = state.signIn.app[name]?.secret ?? ''
          const secret = String(body?.client_secret ?? kept)
          if (!clientId || clientId.length > 200 || !secret) {
            return respond({ detail: 'Enter a Client ID and a Client secret (at most 200 characters)' }, 422)
          }
          state.signIn.app[name] = { client_id: clientId, secret }
        } else if (method === 'DELETE') {
          // Like the backend: 204 without a body.
          state.signIn.app[name] = null
          return respond(null, 204)
        }
        return respond(signInOut())
      }

      if (url === '/api/data/restore/upload' && method === 'POST') {
        const id = `upload-${state.data.restoreUploads.length + 1}`
        state.data.restoreUploads.push({ id, parts: [] })
        return respond({ upload_id: id })
      }
      const restorePart = url.match(/^\/api\/data\/restore\/upload\/([^/]+)\/(\d+)$/)
      if (restorePart && method === 'PUT') {
        const upload = state.data.restoreUploads.find((u) => u.id === restorePart[1])
        if (!upload) return respond({ detail: 'Not found' }, 404)
        const index = Number(restorePart[2])
        const fail = state.data.restoreFailPart
        if (fail && fail.index === index) {
          state.data.restoreFailPart = null
          return respond({ detail: fail.detail }, fail.status)
        }
        const size = init?.body instanceof Blob ? init.body.size : 0
        upload.parts[index] = size
        return respond({ size })
      }
      const restoreFinish = url.match(/^\/api\/data\/restore\/upload\/([^/]+)\/finish$/)
      if (restoreFinish && method === 'POST') {
        if (!state.data.restoreUploads.some((u) => u.id === restoreFinish[1])) {
          return respond({ detail: 'Not found' }, 404)
        }
        if (body?.confirm !== 'REPLACE') return respond({ detail: 'Type REPLACE to confirm' }, 422)
        state.data.restoreFinishes.push(body as { parts: number; sha256: string; confirm: string })
        const answer = state.data.restore
        return 'status' in answer ? respond({ detail: answer.detail }, answer.status) : respond(answer)
      }
      if (url === '/api/data/sync' && method === 'POST') {
        const answer = state.data.sync
        return 'status' in answer ? respond({ detail: answer.detail }, answer.status) : respond(answer)
      }
      if (url === '/api/data/sync-key') {
        if (method === 'POST') {
          state.data.syncKey = { key: 'sync-key-abc123', expires_at: '2026-11-10T12:00:00Z' }
          return respond(state.data.syncKey, 201)
        }
        if (method === 'DELETE') {
          state.data.syncKey = null
          return respond(null, 204)
        }
        return respond({ active: !!state.data.syncKey, expires_at: state.data.syncKey?.expires_at ?? null })
      }

      if (url.startsWith('/api/search?q=') && method === 'GET') {
        const q = decodeURIComponent(url.slice('/api/search?q='.length))
        return respond(state.search(q))
      }

      if (url === '/api/domains') {
        return respond([...builtinSummaries(), ...visibleFields().flatMap(areaSummaries)])
      }

      // ---- learning fields, areas, topics (design.md of learning-fields) ----
      if (url === '/api/fields' && method === 'GET') {
        const it = { id: 'it', title: 'IT', order: 0, published: false, editable: false, areas: builtinSummaries() }
        return respond([it, ...visibleFields().map(fieldOut)])
      }
      if (url === '/api/fields' && method === 'POST') {
        const problem = titleProblem(body?.title)
        if (problem) return respond({ detail: problem }, 422)
        const created = makeField(String(body.title).trim())
        state.fields.push(created)
        return respond(fieldOut(created), 201)
      }
      const fieldAreas = url.match(/^\/api\/fields\/([^/]+)\/areas$/)
      if (fieldAreas && method === 'POST') {
        const f = visibleFields().find((x) => x.id === fieldAreas[1])
        if (!f) return respond({ detail: 'field not found' }, 404)
        if (!f.mine) return respond({ detail: 'Only the owner can change this field' }, 403)
        const slug = String(body?.slug ?? '')
        const problems = []
        if (slug.length < 2 || slug.length > 40 || !KEBAB.test(slug)) {
          problems.push({ msg: 'Value error, the slug must be lowercase kebab-case, 2 to 40 characters', field: 'slug' })
        }
        if (titleProblem(body?.title)) problems.push(...titleProblem(body?.title)!)
        if (problems.length) return respond({ detail: problems }, 422)
        if (slugTaken(slug)) return respond({ detail: `The slug '${slug}' is already taken` }, 409)
        f.areas.push({
          slug,
          title: String(body.title).trim(),
          description: body.description ? String(body.description) : null,
          order: f.areas.length,
          topics: [],
        })
        return respond(areaSummaries(f).find((a) => a.id === slug), 201)
      }
      const fieldOne = url.match(/^\/api\/fields\/([^/]+)$/)
      if (fieldOne && (method === 'PATCH' || method === 'DELETE')) {
        const f = visibleFields().find((x) => x.id === fieldOne[1])
        if (!f) return respond({ detail: 'field not found' }, 404)
        if (!f.mine) return respond({ detail: 'Only the owner can change this field' }, 403)
        if (method === 'DELETE') {
          state.fields = state.fields.filter((x) => x !== f)
          return respond(null, 204)
        }
        if (body.published !== undefined && state.auth.owner?.role === 'member') {
          return respond({ detail: 'Only the admin can publish fields' }, 403)
        }
        if (body.title !== undefined) {
          const problem = titleProblem(body.title)
          if (problem) return respond({ detail: problem }, 422)
          f.title = String(body.title).trim()
        }
        if (body.order !== undefined) f.order = body.order
        if (body.published !== undefined) f.published = !!body.published
        return respond(fieldOut(f))
      }
      const areaTopics = url.match(/^\/api\/areas\/([^/]+)\/topics$/)
      const areaOne = url.match(/^\/api\/areas\/([^/]+)$/)
      if ((areaTopics && method === 'PUT') || (areaOne && (method === 'PATCH' || method === 'DELETE'))) {
        const slug = (areaTopics ?? areaOne)![1]
        const owner = visibleFields().find((f) => f.areas.some((a) => a.slug === slug))
        const area = owner?.areas.find((a) => a.slug === slug)
        if (!owner || !area) return respond({ detail: `unknown area '${slug}'` }, 404)
        if (!owner.mine) return respond({ detail: 'Only the owner can change this area' }, 403)
        if (areaOne && method === 'DELETE') {
          owner.areas = owner.areas.filter((a) => a !== area)
          return respond(null, 204)
        }
        if (areaOne) {
          if (body.title !== undefined) {
            const problem = titleProblem(body.title)
            if (problem) return respond({ detail: problem }, 422)
            area.title = String(body.title).trim()
          }
          if (body.description !== undefined) area.description = body.description ? String(body.description) : null
          if (body.order !== undefined) area.order = body.order
          return respond(areaSummaries(owner).find((a) => a.id === slug))
        }
        const topics = (body?.topics ?? []) as TopicInput[]
        const problems: { msg: string; field: string }[] = []
        const seen = new Set<string>()
        if (topics.length > 300) problems.push({ msg: 'Value error, at most 300 topics', field: 'topics' })
        for (const t of topics) {
          if (!KEBAB.test(t.slug ?? '') || t.slug.length < 2 || t.slug.length > 40) {
            problems.push({ msg: `Value error, the slug '${t.slug}' must be lowercase kebab-case`, field: 'topics' })
          }
          if (!String(t.title ?? '').trim()) problems.push({ msg: `Value error, the topic '${t.slug}' needs a title`, field: 'topics' })
          if (seen.has(t.slug)) problems.push({ msg: `Value error, the slug '${t.slug}' is used twice`, field: 'topics' })
          seen.add(t.slug)
        }
        for (const t of topics) {
          if (t.parent && !seen.has(t.parent)) {
            problems.push({ msg: `Value error, the parent '${t.parent}' of '${t.slug}' does not exist`, field: 'topics' })
          }
        }
        for (const t of topics) {
          let at: string | null | undefined = t.parent
          for (let hops = 0; at && hops <= topics.length; hops++) {
            if (at === t.slug) {
              problems.push({ msg: `Value error, '${t.slug}' is its own ancestor`, field: 'topics' })
              break
            }
            at = topics.find((x) => x.slug === at)?.parent
          }
        }
        if (problems.length) return respond({ detail: problems }, 422)
        area.topics = topics.map((t) => ({
          slug: t.slug,
          title: t.title.trim(),
          description: t.description || null,
          parent: t.parent || null,
        }))
        return respond(customRoadmap(slug))
      }
      if (url === '/api/lessons/extract-file' && method === 'POST') {
        const file = init?.body instanceof FormData ? init.body.get('file') : null
        if (!(file instanceof File)) return respond({ detail: [{ msg: 'Field required' }] }, 422)
        const answer = await state.extractFile(file)
        return 'status' in answer ? respond({ detail: answer.detail }, answer.status) : respond(answer)
      }
      const lesson = url.match(/^\/api\/lessons\/([^/]+)\/([^/]+)$/)
      if (lesson) {
        const fullId = `${lesson[1]}/${lesson[2]}`
        if (!roadmapOf(lesson[1])?.nodes.some((n) => n.full_id === fullId)) {
          return respond({ detail: `unknown node '${fullId}'` }, 404)
        }
        if (method === 'PUT') {
          if (body.body.trim()) {
            state.lessons[fullId] = {
              node_id: fullId,
              body: body.body,
              source: body.source,
              updated_at: '2026-11-07T00:00:00Z',
            }
          } else delete state.lessons[fullId]
        }
        return respond(state.lessons[fullId] ?? { node_id: fullId, body: '', source: null, updated_at: null })
      }
      if (url === '/api/resources/sync' && method === 'POST') {
        const domain = String(body?.domain)
        if (!state.resourceMappings.includes(domain)) {
          return respond({ detail: `no resource mapping for domain '${domain}'` }, 404)
        }
        if (state.syncJobs[domain]?.state !== 'running') {
          state.syncJobs[domain] = {
            ...idleJob(domain),
            state: 'running',
            commit: 'abc1234',
            started_at: '2026-11-08T09:30:00Z',
          }
          pollsLeft[domain] = state.syncPolls
        }
        return respond(state.syncJobs[domain], 202)
      }
      const syncStatus = url.match(/^\/api\/resources\/sync\/([^/]+)$/)
      if (syncStatus) {
        const domain = syncStatus[1]
        // Like the backend: a roadmap without a mapping is 'unavailable' (200, no console error).
        if (!state.resourceMappings.includes(domain)) return respond({ ...idleJob(domain), state: 'unavailable' })
        if (state.syncJobs[domain]?.state === 'running') {
          pollsLeft[domain] = (pollsLeft[domain] ?? 1) - 1
          if (pollsLeft[domain] <= 0) finishSync(domain)
        }
        return respond(state.syncJobs[domain] ?? idleJob(domain))
      }
      if (url === '/api/news/refresh') {
        if (method === 'POST') {
          if (state.newsJob.state !== 'running') {
            state.newsJob = {
              state: 'running',
              started_at: '2026-11-08T10:00:00Z',
              finished_at: null,
              error: null,
              sources: state.newsSources.map((src) => ({ id: src.id, name: src.name, ok: null, items: null, error: null })),
            }
            newsPollsLeft = state.newsRefreshPolls
          }
          return respond(state.newsJob, 202)
        }
        if (state.newsJob.state === 'running') {
          newsPollsLeft -= 1
          if (newsPollsLeft <= 0) finishNewsRefresh()
        }
        return respond(state.newsJob)
      }
      if (url === '/api/journal') return respond(state.journal)
      if (url === '/api/review') return respond(state.review)
      if (url === '/api/review/count') return respond({ due: state.review.due.length })
      if (url.startsWith('/api/review/') && method === 'POST') {
        const nodeId = url.slice('/api/review/'.length)
        const topic = state.review.due.find((t) => t.node_id === nodeId)
        if (!topic) return respond({ detail: 'not a review topic' }, 404)
        const steps = [1, 3, 7, 21, 60]
        const step = (body as { result: string }).result === 'forgot' ? 0 : Math.min(topic.step + 1, 4)
        const done: ReviewTopic = {
          ...topic,
          step,
          last_reviewed_at: new Date().toISOString(),
          due_at: new Date(Date.now() + steps[step] * 86_400_000).toISOString(),
        }
        state.review = { due: state.review.due.filter((t) => t !== topic), upcoming: [done, ...state.review.upcoming] }
        return respond(done)
      }
      if (url === '/api/news' || url.startsWith('/api/news?')) {
        const params = new URL(url, 'http://fake.test').searchParams
        const source = params.get('source')
        const q = (params.get('q') ?? '').trim().toLowerCase()
        const before = params.get('before')
        const limit = Number(params.get('limit') ?? 50)
        const items = state.news
          .filter((n) => !source || n.source === source)
          .filter((n) => !q || n.title.toLowerCase().includes(q) || n.summary.toLowerCase().includes(q))
          .filter((n) => !before || Date.parse(n.published_at) < Date.parse(before))
          .sort((a, b) => Date.parse(b.published_at) - Date.parse(a.published_at))
          .slice(0, limit)
        return respond({
          items,
          sources: state.newsSources.map((src) => ({
            ...src,
            count: state.news.filter((n) => n.source === src.id).length,
            last_ok: null,
            last_error: null,
            last_fetched_at: null,
          })),
          last_refresh_at: state.newsLastRefreshAt,
          stale: state.newsStale,
        })
      }
      const resources = url.match(/^\/api\/resources\/([^/]+)\/([^/]+)$/)
      if (resources) {
        const fullId = `${resources[1]}/${resources[2]}`
        if (!roadmapOf(resources[1])?.nodes.some((n) => n.full_id === fullId)) {
          return respond({ detail: `unknown node '${fullId}'` }, 404)
        }
        const items = state.resources[fullId] ?? []
        return respond({
          node_id: fullId,
          source: 'roadmap.sh',
          commit: items.length ? 'abc1234' : null,
          synced_at: items.length ? state.resourcesSyncedAt : null,
          source_url: `https://roadmap.sh/${resources[1]}`,
          items,
        })
      }
      let match = url.match(/^\/api\/domains\/([^/]+)\/roadmap$/)
      if (match) {
        const found = roadmapOf(match[1])
        return found ? respond(found) : respond({ detail: `unknown domain '${match[1]}'` }, 404)
      }
      match = url.match(/^\/api\/domains\/([^/]+)\/counts$/)
      if (match) {
        const domain = match[1]
        const counts: Record<string, number> = {}
        for (const n of state.notes) {
          if (!n.archived_at && n.node_id?.startsWith(`${domain}/`)) {
            const id = n.node_id.split('/')[1]
            counts[id] = (counts[id] ?? 0) + 1
          }
        }
        const lessons = Object.entries(state.lessons)
          .filter(([id, l]) => id.startsWith(`${domain}/`) && l.body.trim())
          .map(([id]) => id.split('/')[1])
          .sort()
        return respond({ domain, counts, lessons })
      }
      if (url === '/api/ai-providers/types') return respond(state.types)
      if (url === '/api/ai-providers' && method === 'GET') return respond(state.providers.map(withUse))
      const sharingProblem = (b: ProviderIn, current?: ProviderOut) => {
        const willShare = b.shared ?? current?.shared ?? false
        if (b.shared && state.auth.owner?.role === 'member') {
          return { status: 403, detail: 'only the admin can share a provider' }
        }
        if (willShare && b.provider_type === 'claude-code') return { status: 422, detail: 'Claude Code cannot be shared' }
        return null
      }
      if (url === '/api/ai-providers' && method === 'POST') {
        const refused = sharingProblem(body)
        if (refused) return respond({ detail: refused.detail }, refused.status)
        const errors = validate(body)
        if (errors.length) return respond({ detail: errors }, 422)
        if (state.providers.some((p) => p.name === body.name)) {
          return respond({ detail: `The name '${body.name}' is already taken` }, 409)
        }
        const { api_key, ...rest } = body
        const created = makeProvider(body.name, body.provider_type, body.model_name, {
          ...rest,
          base_url: body.base_url ?? null,
          has_key: !!api_key,
          key_hint: api_key ? `\u2026${api_key.slice(-4)}` : null,
          key_kind: api_key ? keyKind(api_key) : null,
        })
        state.providers.push(created)
        return respond(withUse(created), 201)
      }
      if (url === '/api/ai-providers/test' && method === 'POST') {
        const errors = validate(body, body.provider_id)
        if (errors.length) return respond({ detail: errors }, 422)
        const result = await state.test()
        return respond({ ...result, model: body.model_name, tested_at: '2026-11-07T10:00:00Z' })
      }
      const providerMatch = url.match(/^\/api\/ai-providers\/([^/]+)(\/test|\/models)?$/)
      if (providerMatch) {
        const target = find(providerMatch[1])
        if (!target) return respond({ detail: 'provider not found' }, 404)
        if (providerMatch[2] === '/models') {
          return Array.isArray(state.models)
            ? respond({ models: state.models })
            : respond({ detail: state.models.detail }, state.models.status)
        }
        if (providerMatch[2] === '/test') {
          const result = await state.test()
          target.last_test = {
            status: result.status,
            message: result.message,
            latency_ms: result.latency_ms,
            at: '2026-11-07T10:00:00Z',
          }
          if (result.ok) target.last_success_at = '2026-11-07T10:00:00Z'
          return respond({ ...result, model: target.model_name, tested_at: '2026-11-07T10:00:00Z' })
        }
        if (method === 'DELETE') {
          const using = withUse(target).used_by
          if (using.length) {
            return respond(
              {
                detail: 'The provider is in use',
                agents: using.map((u) => ({ id: u.agent_id, name: u.agent_name, role: u.role })),
              },
              409,
            )
          }
          state.providers = state.providers.filter((p) => p !== target)
          return respond(null, 204)
        }
        if (method === 'PUT') {
          const refused = sharingProblem(body, target)
          if (refused) return respond({ detail: refused.detail }, refused.status)
          const errors = validate(body, target.id)
          if (errors.length) return respond({ detail: errors }, 422)
          if (state.providers.some((p) => p !== target && p.name === body.name)) {
            return respond({ detail: `The name '${body.name}' is already taken` }, 409)
          }
          const { api_key, ...rest } = body
          Object.assign(target, rest, { base_url: body.base_url ?? null })
          if (api_key)
            Object.assign(target, { has_key: true, key_hint: `\u2026${api_key.slice(-4)}`, key_kind: keyKind(api_key) })
          return respond(withUse(target))
        }
        return respond(withUse(target))
      }
      if (url === '/api/agents/tools') return respond(AGENT_TOOLS)
      const toolSetMatch = url.match(/^\/api\/agents\/([^/]+)\/tools$/)
      if (toolSetMatch) {
        const id = toolSetMatch[1]
        const own = AGENT_TOOLS.filter((t) => t.agents.includes(id)).map((t) => t.name)
        if (own.length === 0) return respond({ detail: 'unknown agent' }, 404)
        if (method === 'PUT') {
          const attached: string[] = body.attached ?? []
          const foreign = attached.find((t) => !own.includes(t))
          if (foreign) return respond({ detail: `not a tool of this agent: ${foreign}` }, 422)
          state.removedTools[id] = own.filter((t) => !attached.includes(t))
        }
        const removed = state.removedTools[id] ?? []
        return respond({
          agent_id: id,
          attached: own.filter((t) => !removed.includes(t)),
          available: own.filter((t) => removed.includes(t)),
        })
      }
      if (url === '/api/github') {
        const gh = state.github
        if (method === 'PUT') {
          if (gh.refuse) return respond({ detail: gh.refuse.detail }, gh.refuse.status)
          gh.saved = true
          gh.hint = `…${String(body.token).slice(-4)}`
        } else if (method === 'DELETE') {
          gh.saved = false
          gh.hint = null
          return respond(null, 204)
        }
        return respond({ saved: gh.saved, hint: gh.hint })
      }
      if (url === '/api/kh' || url.startsWith('/api/kh/')) {
        const kh = state.kh
        if (url === '/api/kh' && method === 'GET') {
          return respond({
            available: kh.available,
            status: kh.available ? kh.status : 'disconnected',
            email: kh.status === 'connected' && kh.available ? kh.email : null,
            pending: kh.status === 'pending' && kh.available ? kh.pending : null,
          })
        }
        if (!kh.available) return respond({ detail: 'Not found' }, 404)
        if (url === '/api/kh' && method === 'DELETE') {
          kh.status = 'disconnected'
          kh.email = null
          kh.pending = null
          return respond(null, 204)
        }
        if (url === '/api/kh/connect' && method === 'POST') {
          if (kh.connectError) return respond({ detail: kh.connectError.detail }, kh.connectError.status)
          if (kh.status === 'connected') return respond({ detail: 'Already connected: disconnect first.' }, 409)
          kh.status = 'pending'
          kh.pending = {
            verification_uri: 'https://idp.example.test/device',
            verification_uri_complete: 'https://idp.example.test/device?user_code=ABCD-EFGH',
            user_code: 'ABCD-EFGH',
            interval: kh.interval,
            expires_at: '2030-01-01T00:10:00Z',
          }
          return respond(kh.pending)
        }
        if (url === '/api/kh/connect/poll' && method === 'POST') {
          kh.polls += 1
          if (kh.status === 'disconnected') return respond({ detail: 'No sign-in in progress' }, 404)
          if (kh.status === 'connected') {
            return respond({
              status: 'connected',
              interval: null,
              email: kh.email,
              reason: null,
            })
          }
          if (kh.outcome === 'connected') {
            kh.status = 'connected'
            kh.email = kh.accountEmail
            kh.pending = null
            return respond({
              status: 'connected',
              interval: null,
              email: kh.email,
              reason: null,
            })
          }
          if (kh.outcome === 'pending') {
            return respond({
              status: 'pending',
              interval: kh.interval,
              email: null,
              reason: null,
            })
          }
          kh.status = 'disconnected'
          kh.pending = null
          return respond({
            status: kh.outcome,
            interval: null,
            email: null,
            reason: kh.reason,
          })
        }
      }
      if (url === '/api/agents/areas' && method === 'GET') {
        return respond(
          [...builtinSummaries(), ...visibleFields().flatMap(areaSummaries)].map((d) => areaAgentOut(d.id)),
        )
      }
      const areaMatch = url.match(/^\/api\/agents\/areas\/([^/]+)$/)
      if (areaMatch && method === 'PUT') {
        const domain = areaMatch[1]
        if (!areaAgentOut(domain)) return respond({ detail: 'domain not found' }, 404)
        const text = typeof body?.instructions === 'string' ? body.instructions : ''
        if (text.length > 4000) return respond({ detail: 'instructions must be at most 4000 characters' }, 422)
        const chosen: string[] | null = Array.isArray(body?.tools) ? body.tools : null
        const unknown = chosen?.find((t) => !AGENT_TOOLS.some((k) => k.name === t))
        if (unknown) return respond({ detail: `unknown tool: ${unknown}` }, 422)
        const stored = chosen ? [...new Set(chosen)].sort() : null
        if (text === '' && stored === null) delete state.areaAgents[domain]
        else state.areaAgents[domain] = { instructions: text, tools: stored }
        return respond(areaAgentOut(domain))
      }
      if (url === '/api/agents') return respond(AGENT_DEFS.map(agentOut))
      if (url === '/api/agents/shared') {
        const m = mode()
        return respond({
          mode: m,
          used_today: state.shared.used,
          daily_limit: state.shared.limit,
          resets_at: state.shared.resetsAt,
          withdrawn: m === 'none' && state.shared.recentlyUsed,
        })
      }
      const settingsMatch = url.match(/^\/api\/agents\/([^/]+)\/settings$/)
      if (settingsMatch && method === 'PUT') {
        const def = AGENT_DEFS.find((d) => d.id === settingsMatch[1])
        if (!def) return respond({ detail: 'unknown agent' }, 404)
        state.webSearch[def.id] = Boolean(body.web_search)
        return respond(agentOut(def))
      }
      const agentMatch = url.match(/^\/api\/agents\/([^/]+)\/provider$/)
      if (agentMatch) {
        const def = AGENT_DEFS.find((d) => d.id === agentMatch[1])
        if (!def) return respond({ detail: 'unknown agent' }, 404)
        if (method === 'PUT') {
          if (body.primary_provider_id && body.primary_provider_id === body.fallback_provider_id) {
            return respond({ detail: 'The fallback must differ from the primary provider' }, 422)
          }
          const unknown = [body.primary_provider_id, body.fallback_provider_id].some((pid) => pid && !find(pid))
          if (unknown) return respond({ detail: 'unknown provider' }, 404)
          state.assignments[def.id] = { primary: body.primary_provider_id, fallback: body.fallback_provider_id }
        }
        return respond(agentOut(def))
      }
      if (url === '/api/agent/chat') {
        const chatBody = body as ChatRequest
        const override = chatBody.provider_id ? find(chatBody.provider_id) : undefined
        if (chatBody.provider_id && !override) return respond({ detail: 'unknown provider' }, 404)
        const resolved = override ?? effective(chatBody.agent_id).provider ?? null
        if (!resolved) return respond({ detail: 'No AI provider is active. Configure one in Settings.' }, 409)
        if (!override && mode() === 'shared') {
          // One count per request on the shared provider; over the limit nothing runs.
          if (state.shared.used >= state.shared.limit) {
            const detail = `Daily limit reached: you have used today's ${state.shared.limit} requests on the shared provider. Add your own provider in Settings, or try again tomorrow.`
            return respond({ detail }, 429)
          }
          state.shared.used += 1
          state.shared.recentlyUsed = true
        }
        // Stored chats follow the backend contract (design.md of chat-session-history).
        const stored = state.chatSessions.find((s) => s.id === chatBody.session_id)
        if (chatBody.retry_from && !chatBody.session_id) return respond({ detail: 'retry_from needs a session_id' }, 400)
        if (chatBody.session_id && chatBody.messages.length !== 1) {
          return respond({ detail: 'a request with a session_id carries only the new user message' }, 400)
        }
        if (chatBody.session_id && !stored) return respond({ detail: 'chat session not found' }, 404)
        const cut = chatBody.retry_from
          ? (stored?.messages.findIndex((m) => m.id === chatBody.retry_from && m.role === 'user') ?? -1)
          : -1
        if (chatBody.retry_from && cut < 0) return respond({ detail: 'chat message not found' }, 404)
        const answer = state.chat(chatBody, resolved)
        if ('status' in answer) return respond({ detail: answer.detail }, answer.status)
        const now = new Date().toISOString()
        const first = chatBody.messages.find((m) => m.role === 'user') ?? chatBody.messages[0]
        const session: ChatSessionDetail = stored ?? {
          id: `chat-${++chatSeq}`,
          title: (first.display ?? first.content).split(/\s+/).filter(Boolean).join(' ').slice(0, 60).trim() || 'New chat',
          created_at: now,
          last_message_at: now,
          message_count: 0,
          messages: [],
        }
        if (cut >= 0) session.messages.splice(cut)
        const blank = {
          display: null, agent_id: null, attachments: [] as string[], steps: [] as AgentStep[], stopped: false,
          provider: null, fallback_used: false, effort: null, created_at: now,
        }
        chatBody.messages.forEach((m, i) => {
          const last = i === chatBody.messages.length - 1
          session.messages.push({
            ...blank,
            id: `msg-${++chatSeq}`,
            role: m.role,
            content: m.content,
            display: m.role === 'user' ? (m.display ?? null) : null,
            agent_id: m.role === 'user' ? chatBody.agent_id : null,
            attachments: last ? (chatBody.attachments ?? []).map((a) => a.name) : [],
          })
        })
        const provider = answer.provider ?? { id: resolved.id, name: resolved.name, model: resolved.model_name }
        session.messages.push({
          ...blank,
          id: `msg-${++chatSeq}`,
          role: 'assistant',
          content: answer.reply,
          steps: answer.steps ?? [],
          stopped: answer.stopped ?? false,
          provider: { name: provider.name, model: provider.model },
          fallback_used: answer.fallback_used ?? false,
          effort: answer.effort ?? chatBody.effort ?? 'medium',
        })
        session.last_message_at = now
        session.message_count = session.messages.length
        state.chatSessions = [session, ...state.chatSessions.filter((s) => s !== session)]
        const reply = {
          session: { id: session.id, title: session.title },
          user_message_id: session.messages.at(-2)!.id,
          assistant_message_id: session.messages.at(-1)!.id,
          steps: [],
          changed_lessons: [],
          stopped: false,
          provider: { id: resolved.id, name: resolved.name, model: resolved.model_name },
          fallback_used: false,
          effort: chatBody.effort ?? 'medium',
          ...answer,
        }
        if (!headers.Accept?.includes('ndjson')) return respond(reply)
        // A streamed answer (change agent-streaming): the steps, the text in two parts, then done.
        const lines = [
          ...(reply.steps ?? []).map((step) => ({ type: 'step', step })),
          { type: 'text', text: reply.reply.slice(0, Math.ceil(reply.reply.length / 2)) },
          { type: 'text', text: reply.reply.slice(Math.ceil(reply.reply.length / 2)) },
          { type: 'done', answer: reply },
        ]
        return Promise.resolve(
          new Response(lines.map((l) => JSON.stringify(l) + '\n').join(''), {
            status: 200,
            headers: { 'Content-Type': 'application/x-ndjson' },
          }),
        )
      }
      if (url === '/api/agent/sessions' && method === 'GET') {
        const sessions = state.chatSessions.map(({ messages: _messages, ...summary }) => summary)
        return respond({ sessions, total: sessions.length })
      }
      match = url.match(/^\/api\/agent\/sessions\/([^/]+)$/)
      if (match) {
        const session = state.chatSessions.find((s) => s.id === match![1])
        if (!session) return respond({ detail: 'chat session not found' }, 404)
        if (method === 'GET') return respond(session)
        if (method === 'DELETE') {
          state.chatSessions = state.chatSessions.filter((s) => s !== session)
          return respond(null, 204)
        }
        if (method === 'PATCH') {
          const title = String((body as { title?: unknown }).title ?? '').trim()
          if (!title || title.length > 120) {
            return respond({ detail: [{ msg: 'Value error, the title must have 1 to 120 characters' }] }, 422)
          }
          session.title = title
          const { messages: _messages, ...summary } = session
          return respond(summary)
        }
      }
      // ---- practice exams (api.md of practice-exams) ----
      {
        const areaField = (slug: string) => state.fields.find((f) => f.areas.some((a) => a.slug === slug))
        const visibleArea = (slug: string) => {
          const f = areaField(slug)
          return f && (f.mine || f.published) ? f : undefined
        }
        const bankOut = (b: FakeBank): Bank => {
          const topics = (state.fields.flatMap((f) => f.areas).find((a) => a.slug === b.area)?.topics ?? []).map((t) => ({
            slug: t.slug,
            title: t.title,
            count: b.questions.filter((q) => q.topic === t.slug).length,
          }))
          return {
            id: b.id,
            area: b.area,
            title: b.title,
            rules: b.rules,
            question_count: b.questions.length,
            critical_count: b.questions.filter((q) => q.critical).length,
            topics,
            images_missing: b.questions.filter((q) => q.image !== null && !q.hasImage).length,
            bookmarked_count: b.questions.filter((q) => state.bookmarks.has(q.id)).length,
            created_at: '2026-11-14T09:00:00Z',
          }
        }
        const questionOut = (q: FakeQuestion) => ({
          id: q.id,
          number: q.number,
          topic: q.topic,
          text: q.text,
          options: q.options,
          critical: q.critical,
          has_image: q.hasImage,
          last_correct: state.practice[q.id]?.last_correct ?? null,
          last_choice: state.practice[q.id]?.last_choice ?? null,
          bookmarked: state.bookmarks.has(q.id),
        })
        const visibleBank = (id: string) => {
          const b = state.banks.find((x) => x.id === id)
          return b && visibleArea(b.area) ? b : undefined
        }
        const findQuestion = (id: string) => {
          for (const b of state.banks) {
            const q = b.questions.find((x) => x.id === id)
            if (q && visibleArea(b.area)) return { bank: b, question: q }
          }
          return undefined
        }
        const examOf = (id: string) => state.exams.find((e) => e.id === id && e.mine)
        const examOut = (e: FakeExam) => {
          const bank = state.banks.find((b) => b.id === e.bank_id)!
          const byId = new Map(bank.questions.map((q) => [q.id, q]))
          const questions = e.question_ids.map((qid) => ({ ...questionOut(byId.get(qid)!), last_correct: null, last_choice: null }))
          return {
            id: e.id,
            bank_id: e.bank_id,
            started_at: e.started_at,
            deadline: e.deadline,
            submitted_at: e.submitted_at,
            questions,
            answers: e.answers,
            // The correct options leave the fake only here, once the test is submitted.
            result:
              e.submitted_at !== null
                ? {
                    score: e.score,
                    total: e.question_ids.length,
                    passed: e.passed,
                    failed_on_critical: e.failed_on_critical,
                    review: e.question_ids.map((qid) => {
                      const q = byId.get(qid)!
                      const choice = e.answers[qid] ?? null
                      return {
                        question_id: qid,
                        number: q.number,
                        choice,
                        answer: q.answer,
                        correct: choice === q.answer,
                        explanation: q.explanation,
                      }
                    }),
                  }
                : null,
          }
        }
        /**
         * The fake draws in a fixed order (no shuffle): the first `min_critical` critical questions,
         * then `per_topic` counts of the non-critical ones of each topic, then the remaining
         * non-critical ones by number, up to `questions`.
         */
        const draw = (bank: FakeBank) => {
          const { questions: count, min_critical, per_topic } = bank.rules
          const picked: FakeQuestion[] = []
          const take = (list: FakeQuestion[], n: number) => {
            for (const q of list) {
              if (n <= 0 || picked.length >= count) break
              if (!picked.includes(q)) {
                picked.push(q)
                n -= 1
              }
            }
          }
          take(
            bank.questions.filter((q) => q.critical),
            min_critical,
          )
          for (const [topic, n] of Object.entries(per_topic)) {
            take(
              bank.questions.filter((q) => !q.critical && q.topic === topic),
              n,
            )
          }
          take(
            bank.questions.filter((q) => !q.critical),
            count,
          )
          return picked.map((q) => q.id)
        }
        const GRACE_MS = 30_000

        let m = url.match(/^\/api\/areas\/([^/]+)\/banks$/)
        if (m) {
          const field = visibleArea(m[1])
          if (!field) return respond({ detail: 'area not found' }, 404)
          if (method === 'GET') return respond(state.banks.filter((b) => b.area === m![1]).map(bankOut))
          if (method === 'POST') {
            if (!field.mine) return respond({ detail: 'only the owner can import questions' }, 403)
            const file = init?.body instanceof FormData ? init.body.get('file') : null
            if (!(file instanceof File)) return respond({ detail: [{ question: null, msg: 'file is required' }] }, 422)
            state.bankImports.push(file.name)
            let parsed: {
              title?: string
              rules?: BankRules
              questions?: {
                number: number
                topic: string
                text: string
                options: string[]
                answer: number
                critical?: boolean
                image?: string
                explanation?: string
              }[]
            }
            try {
              parsed = JSON.parse(await readText(file))
            } catch {
              return respond({ detail: [{ question: null, msg: 'the file is not valid JSON' }] }, 422)
            }
            const topicSlugs = new Set(field.areas.find((a) => a.slug === m![1])!.topics.map((t) => t.slug))
            const problems: { question: number | null; msg: string }[] = []
            for (const q of parsed.questions ?? []) {
              if (!topicSlugs.has(q.topic)) {
                problems.push({ question: q.number, msg: `topic ${q.topic} is not a topic of this area` })
              }
              if (!Number.isInteger(q.answer) || q.answer < 1 || q.answer > q.options.length) {
                problems.push({ question: q.number, msg: `answer ${q.answer} is not one of the ${q.options.length} options` })
              }
            }
            if (problems.length > 0) return respond({ detail: problems.slice(0, 50) }, 422)
            const bank = makeBank(
              m[1],
              parsed.title ?? 'Untitled',
              (parsed.questions ?? []).map((q) => ({
                topic: q.topic,
                text: q.text,
                options: q.options,
                answer: q.answer,
                critical: q.critical ?? false,
                // A JSON import names its pictures; they are added later (or come in a zip).
                image: q.image ?? null,
                explanation: q.explanation ?? null,
              })),
              parsed.rules,
            )
            state.banks.push(bank)
            return respond(bankOut(bank), 201)
          }
        }
        m = url.match(/^\/api\/banks\/([^/]+)\/images$/)
        if (m && method === 'POST') {
          const bank = visibleBank(m[1])
          if (!bank) return respond({ detail: 'bank not found' }, 404)
          if (!visibleArea(bank.area)?.mine) return respond({ detail: 'only the owner can add pictures' }, 403)
          const files = init?.body instanceof FormData ? init.body.getAll('files').filter((f): f is File => f instanceof File) : []
          state.pictureRequests.push(files.map((f) => f.name))
          if (files.reduce((n, f) => n + f.size, 0) > 4 * 1024 * 1024) {
            return respond({ detail: 'the request is too large (4 MB at most)' }, 413)
          }
          const added: string[] = []
          const unknown: string[] = []
          for (const f of files) {
            const hit = bank.questions.filter((q) => q.image === f.name)
            for (const q of hit) q.hasImage = true
            if (hit.length > 0) added.push(f.name)
            else unknown.push(f.name)
          }
          return respond({ added, unknown, missing: bank.questions.filter((q) => q.image !== null && !q.hasImage).length })
        }
        m = url.match(/^\/api\/banks\/([^/?]+)\/questions(?:\?(.*))?$/)
        if (m && method === 'GET') {
          const bank = visibleBank(m[1])
          if (!bank) return respond({ detail: 'bank not found' }, 404)
          const params = new URLSearchParams(m[2] ?? '')
          const topic = params.get('topic')
          return respond(
            bank.questions
              .filter((q) => (!topic || q.topic === topic) && (params.get('critical') !== 'true' || q.critical))
              .filter((q) => params.get('wrong') !== 'true' || state.practice[q.id]?.last_correct === false)
              .filter((q) => params.get('bookmarked') !== 'true' || state.bookmarks.has(q.id))
              .sort((a, b) => a.number - b.number)
              .map(questionOut),
          )
        }
        m = url.match(/^\/api\/questions\/([^/]+)\/answer$/)
        if (m && method === 'POST') {
          const found = findQuestion(m[1])
          if (!found) return respond({ detail: 'question not found' }, 404)
          const choice = Number(body?.choice)
          if (!Number.isInteger(choice) || choice < 1 || choice > found.question.options.length) {
            return respond({ detail: [{ msg: 'choice is not one of the options' }] }, 422)
          }
          const correct = choice === found.question.answer
          const before = state.practice[m[1]]
          state.practice[m[1]] = {
            last_correct: correct,
            times_wrong: (before?.times_wrong ?? 0) + (correct ? 0 : 1),
            last_choice: choice,
          }
          return respond({ correct, answer: found.question.answer, explanation: found.question.explanation })
        }
        m = url.match(/^\/api\/questions\/([^/]+)\/bookmark$/)
        if (m && method === 'PUT') {
          const found = findQuestion(m[1])
          if (!found) return respond({ detail: 'question not found' }, 404)
          const on = body?.bookmarked === true
          if (on) state.bookmarks.add(m[1])
          else state.bookmarks.delete(m[1])
          return respond({ bookmarked: on })
        }
        m = url.match(/^\/api\/banks\/([^/]+)\/exams$/)
        if (m) {
          const bank = visibleBank(m[1])
          if (!bank) return respond({ detail: 'bank not found' }, 404)
          if (method === 'POST') {
            const now = Date.now()
            const exam: FakeExam = {
              id: `exam-${state.exams.length + 1}`,
              bank_id: bank.id,
              mine: true,
              question_ids: draw(bank),
              answers: {},
              started_at: new Date(now).toISOString(),
              deadline: new Date(now + bank.rules.minutes * 60_000).toISOString(),
              submitted_at: null,
              score: null,
              passed: null,
              failed_on_critical: [],
            }
            state.exams.unshift(exam)
            return respond(examOut(exam), 201)
          }
          if (method === 'GET') {
            return respond(
              state.exams
                .filter((e) => e.mine && e.bank_id === bank.id)
                .map((e) => ({
                  id: e.id,
                  started_at: e.started_at,
                  submitted_at: e.submitted_at,
                  score: e.score,
                  total: e.question_ids.length,
                  passed: e.passed,
                })),
            )
          }
        }
        m = url.match(/^\/api\/exams\/([^/]+)$/)
        if (m && method === 'GET') {
          const exam = examOf(m[1])
          return exam ? respond(examOut(exam)) : respond({ detail: 'test not found' }, 404)
        }
        m = url.match(/^\/api\/exams\/([^/]+)\/(answers|submit)$/)
        if (m) {
          const exam = examOf(m[1])
          if (!exam) return respond({ detail: 'test not found' }, 404)
          const sent = (body?.answers ?? {}) as Record<string, number>
          if (m[2] === 'answers' && method === 'PUT') {
            if (exam.submitted_at) return respond({ detail: 'the test is finished' }, 409)
            exam.answers = { ...exam.answers, ...sent }
            return respond({ saved: Object.keys(exam.answers).length })
          }
          if (m[2] === 'submit' && method === 'POST') {
            if (exam.submitted_at) return respond({ detail: 'the test is finished' }, 409)
            const bank = state.banks.find((b) => b.id === exam.bank_id)!
            // After deadline + grace the stored answers count and later ones are ignored.
            if (Date.now() <= new Date(exam.deadline).getTime() + GRACE_MS) exam.answers = { ...exam.answers, ...sent }
            const byId = new Map(bank.questions.map((q) => [q.id, q]))
            const wrong = exam.question_ids.map((id) => byId.get(id)!).filter((q) => exam.answers[q.id] !== q.answer)
            exam.score = exam.question_ids.length - wrong.length
            exam.failed_on_critical = bank.rules.critical_fails ? wrong.filter((q) => q.critical).map((q) => q.number) : []
            exam.passed = exam.score >= bank.rules.pass_mark && exam.failed_on_critical.length === 0
            exam.submitted_at = new Date().toISOString()
            for (const id of exam.question_ids) {
              const right = exam.answers[id] === byId.get(id)!.answer
              const before = state.practice[id]
              state.practice[id] = { last_correct: right, times_wrong: (before?.times_wrong ?? 0) + (right ? 0 : 1) }
            }
            return respond(examOut(exam))
          }
        }
        m = url.match(/^\/api\/questions\/([^/]+)\/image$/)
        if (m) {
          const found = findQuestion(m[1])
          if (!found?.question.hasImage) return respond({ detail: 'no image' }, 404)
          return Promise.resolve(new Response('png', { status: 200, headers: { 'Content-Type': 'image/png' } }))
        }
      }
      if (url === '/api/notes' && method === 'DELETE') {
        if (body?.confirm !== 'DELETE') return respond({ detail: 'Type DELETE to confirm' }, 422)
        state.notes = []
        return respond(null, 204)
      }
      if (url === '/api/notes' && method === 'GET') return respond(state.notes.filter((n) => !n.archived_at))
      if (url === '/api/notes?archived=true' && method === 'GET') {
        return respond(
          state.notes
            .filter((n) => n.archived_at)
            .sort((a, b) => (b.archived_at ?? '').localeCompare(a.archived_at ?? '')),
        )
      }
      if (url === '/api/notes/import') {
        const sent = init?.body instanceof FormData ? init.body.getAll('files').flatMap((f) => (f instanceof File ? [f.name] : [])) : []
        state.importRequests.push(sent)
        const results = (state.importResults ?? []).filter((r) => sent.includes(r.filename))
        for (const r of results) if (r.outcome === 'created' && r.note) state.notes.unshift(r.note)
        return respond({ results })
      }
      const source = (n: Note) => state.sources[n.id] ?? `<title>${n.title}</title><p>${n.title}</p>`
      const sha = (html: string) => `sha-${html.length}-${[...html].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7)}`
      const detail = (n: Note) => ({ ...n, body_text: source(n), content_sha256: sha(source(n)) })
      match = url.match(/^\/api\/notes\/([^/]+)\/original$/)
      if (match) {
        const note = state.notes.find((n) => n.id === match![1])
        if (!note) return respond({ detail: 'note not found' }, 404)
        return Promise.resolve(new Response(source(note), { status: 200, headers: { 'Content-Type': 'text/html' } }))
      }
      match = url.match(/^\/api\/notes\/([^/]+)\/content$/)
      if (match && method === 'PUT') {
        const note = state.notes.find((n) => n.id === match![1])
        if (!note) return respond({ detail: 'note not found' }, 404)
        const html = String(body.html ?? '').trim()
        if (!html) return respond({ detail: 'the page must not be empty' }, 422)
        if (body.base_sha256 && body.base_sha256 !== sha(source(note))) {
          return respond({ detail: 'the page changed since you opened it' }, 409)
        }
        state.sources[note.id] = html
        return respond(detail(note))
      }
      match = url.match(/^\/api\/notes\/([^/]+)$/)
      if (match) {
        const note = state.notes.find((n) => n.id === match![1])
        if (!note) return respond({ detail: 'note not found' }, 404)
        if (method === 'PATCH') {
          if (body.title !== undefined) note.title = body.title
          if (body.node_id !== undefined) note.node_id = body.node_id
          if (body.archived !== undefined) {
            note.archived_at = body.archived ? (note.archived_at ?? new Date().toISOString()) : null
          }
          return respond(detail(note))
        }
        if (method === 'DELETE') {
          state.notes = state.notes.filter((n) => n !== note)
          return respond(null, 204)
        }
        return respond(detail(note))
      }
      return respond({ detail: `unhandled ${method} ${url}` }, 500)
    }),
  )
  return state
}
