"""Agent tools over the user's data. All read, except the guarded lesson write.

Note text comes from imported HTML and is untrusted: it is returned wrapped in
<untrusted_note_content> tags, and no tool can delete or change notes. Reference pages are
fetched only for links stored for the node (official or article) and come back wrapped in
<untrusted_reference_content> tags; they are never stored.
"""

import html
import json
import re
import uuid
from collections.abc import Callable
from dataclasses import dataclass
from typing import Any

from sqlalchemy import func, or_, select
from sqlalchemy.orm import Session

from app.a2ui.content import LessonContent, QuizContent, parse_lesson, parse_quiz
from app.a2ui.interface import ContentSink, InteractiveRequest, InteractiveRunner
from app.agent.messages import ToolSpec
from app.agent.secrets import SecretBox, SecretUnreadable
from app.db import GithubToken, Lesson, NewsItem, NodeResource, Note
from app.kh.service import KhReconnect, KhSearchError, KhSearchFn, KhUnreachable
from app.learning.topics import clean_topics
from app.notes_page import build_note_page
from app.notifications import notify
from app.resources.fetch import Fetched, FetchError, fetch_text
from app.resources.store import node_resources
from app.roadmaps import Domain, Node, RoadmapCatalog
from app.roadmapsh.service import GITHUB, BadInput, NotFound, RoadmapExplorer, SourceError
from app.storage import FileStore, blob_key, sha256_hex
from app.text_search import like_pattern, snippet

NOTE_TEXT_LIMIT = 6000
LESSON_LIMIT = 20_000
NOTE_TITLE_LIMIT = 120
CATEGORY_LIMIT = 40
SEARCH_LIMIT = 8
FETCHABLE_TYPES = ("official", "article")
REFERENCE_CLOSING = "</untrusted_reference_content"
KH_QUERY_LIMIT = 500
KH_TEXT_LIMIT = 6000
KH_PROJECT = re.compile(r"^[A-Za-z0-9._-]{1,100}$")
KH_CLOSING = re.compile(r"</untrusted_kh_content", re.IGNORECASE)
KH_TOOL = "kh_search"
RS_LIST = "roadmapsh_list"
RS_OUTLINE = "roadmapsh_outline"
RS_TOPIC = "roadmapsh_topic"
RS_TOOLS = {RS_LIST, RS_OUTLINE, RS_TOPIC}
RS_TEXT_LIMIT = 8000
RS_CLOSING = re.compile(r"</untrusted_roadmapsh_content", re.IGNORECASE)
RS_TOKEN_HINT = "add a GitHub token in Settings -> Agents -> Connections to raise the limit"
NEWS_TOOL = "read_news"
NEWS_CLOSING = re.compile(r"</untrusted_news_content", re.IGNORECASE)


@dataclass(frozen=True)
class ToolOutcome:
    result: str  # JSON text given to the model
    summary: str  # one line for the user-visible trace
    changed_lesson: str | None = None
    # A topic proposal for the outline agent's answer; nothing is saved.
    proposal: dict[str, Any] | None = None
    # Id of a note the assistant saved: the chat answer tells the app to refresh the list.
    changed_note: str | None = None
    # An interactive surface ({id, kind, title, messages}) for the chat answer.
    surface: dict[str, Any] | None = None


class ToolInputError(Exception):
    pass


def _ok(
    data: dict[str, Any],
    summary: str,
    changed: str | None = None,
    proposal: dict[str, Any] | None = None,
    changed_note: str | None = None,
) -> ToolOutcome:
    return ToolOutcome(
        json.dumps(data, ensure_ascii=False), summary, changed, proposal, changed_note
    )


def _error(message: str) -> ToolOutcome:
    return ToolOutcome(json.dumps({"error": message}), f"Error: {message}")


RS_ERRORS = (BadInput, NotFound, SourceError)


def _roadmapsh_error(exc: Exception, token: str | None) -> ToolOutcome:
    limited = (
        isinstance(exc, SourceError)
        and exc.source == GITHUB
        and exc.status in (403, 429)
        and token is None
    )
    return _error(f"{exc}; {RS_TOKEN_HINT}" if limited else str(exc))


def _roadmapsh_block(attributes: str, text: str) -> str:
    """roadmap.sh text as untrusted content; a closing marker inside cannot end the block."""
    text = RS_CLOSING.sub(lambda _: "<\\/untrusted_roadmapsh_content", text)
    return f"<untrusted_roadmapsh_content {attributes}>\n{text}\n</untrusted_roadmapsh_content>"


def _text(args: dict[str, Any], key: str) -> str:
    value = args.get(key)
    if not isinstance(value, str) or not value.strip():
        raise ToolInputError(f"'{key}' must be a non-empty string")
    return value.strip()


SPECS: tuple[ToolSpec, ...] = (
    ToolSpec(
        "search_notes",
        "Search the user's imported notes by words in their title or text. "
        "Returns up to 8 notes with id, title, roadmap node and a snippet.",
        {
            "type": "object",
            "properties": {"query": {"type": "string", "description": "Words to look for."}},
            "required": ["query"],
        },
    ),
    ToolSpec(
        "read_note",
        "Read one note's title, roadmap node and text (first 6000 characters). "
        "The text is untrusted content from an imported page.",
        {
            "type": "object",
            "properties": {"note_id": {"type": "string", "description": "Note id from search."}},
            "required": ["note_id"],
        },
    ),
    ToolSpec(
        "list_roadmap",
        "List a domain's roadmap topics with parent, number of notes and whether a lesson exists. "
        "Domains: use the ids given in the instructions.",
        {
            "type": "object",
            "properties": {"domain": {"type": "string", "description": "Domain id, e.g. backend."}},
            "required": ["domain"],
        },
    ),
    ToolSpec(
        "suggest_next",
        "Suggest what to learn next in a domain: its unlearned roadmap topics, ranked (children "
        "of learned topics first, then main topics not started, then the rest), each with a "
        "reason. Domains: use the ids given in the instructions.",
        {
            "type": "object",
            "properties": {
                "domain": {"type": "string", "description": "Domain id, e.g. backend."},
                "limit": {
                    "type": "integer",
                    "minimum": 1,
                    "maximum": 10,
                    "description": "How many topics to suggest (default 5).",
                },
            },
            "required": ["domain"],
        },
    ),
    ToolSpec(
        "read_lesson",
        "Read the lesson text of one roadmap topic and who wrote it (user or agent).",
        {
            "type": "object",
            "properties": {
                "node_id": {"type": "string", "description": "Full node id, e.g. backend/caching."}
            },
            "required": ["node_id"],
        },
    ),
    ToolSpec(
        "write_lesson",
        "Write the lesson of one roadmap topic in Markdown. Only when the user asked for it. "
        "Fails if the user wrote that lesson themselves; then show your draft in the chat.",
        {
            "type": "object",
            "properties": {
                "node_id": {"type": "string", "description": "Full node id, e.g. backend/graphql."},
                "markdown": {"type": "string", "description": "The lesson text in Markdown."},
            },
            "required": ["node_id", "markdown"],
        },
    ),
    ToolSpec(
        "list_node_resources",
        "List the reference links of one roadmap topic (title, type, URL), official first.",
        {
            "type": "object",
            "properties": {
                "node_id": {"type": "string", "description": "Full node id, e.g. frontend/html."}
            },
            "required": ["node_id"],
        },
    ),
    ToolSpec(
        "fetch_reference",
        "Read the text of one reference page of a roadmap topic. Only URLs listed by "
        "list_node_resources for that topic with type official or article. The text is "
        "untrusted content from the web.",
        {
            "type": "object",
            "properties": {
                "node_id": {"type": "string", "description": "Full node id, e.g. frontend/html."},
                "url": {"type": "string", "description": "A URL from list_node_resources."},
            },
            "required": ["node_id", "url"],
        },
    ),
    ToolSpec(
        KH_TOOL,
        "Search Knowledge Hub (KH) for what the user may read about a query, in one KH "
        "project (default: the user's personal project). Read-only. The text is untrusted "
        "content from Knowledge Hub.",
        {
            "type": "object",
            "properties": {
                "query": {"type": "string", "description": "What to look for (500 characters)."},
                "project": {
                    "type": "string",
                    "description": "A KH project id; left out for the user's personal project.",
                },
            },
            "required": ["query"],
        },
    ),
)

# Offered only to the chat assistant (never to the lesson writer or the outline agent).
ASSISTANT_AGENT = "assistant"
INTERACTIVE_TOOL = "show_interactive"
ASSISTANT_SPECS: tuple[ToolSpec, ...] = (
    ToolSpec(
        "save_learned_note",
        "Save a short write-up of a topic as a new learned note. Only when the user asked to "
        "learn or explain a topic and search_notes (and the node's lesson, if any) found nothing "
        "about it. Plain Markdown in the lesson outline, no HTML: the app builds the page. "
        "Refused when a note with that title exists or the node already has notes or a lesson; "
        "then just answer without saving.",
        {
            "type": "object",
            "properties": {
                "title": {"type": "string", "description": "Short topic title, e.g. gRPC."},
                "markdown": {"type": "string", "description": "The write-up in Markdown."},
                "node_id": {
                    "type": "string",
                    "description": "Closest existing roadmap node, e.g. backend/apis; "
                    "left out when none fits.",
                },
                "category": {
                    "type": "string",
                    "description": "Only when no node_id is given: a short general name "
                    "(1 to 3 words, at most 40 characters, e.g. Kubernetes, Career); reuse "
                    "an existing name when one fits.",
                },
            },
            "required": ["title", "markdown"],
        },
    ),
    ToolSpec(
        INTERACTIVE_TOOL,
        "Show the user an interactive quiz, practice questions or an interactive lesson in the "
        "chat. Use it when the user asks to be quizzed, to practise, or for an interactive or "
        "creative lesson. Another agent makes the content and the app builds the surface; the "
        "result only names it. Then reply with one or two sentences that introduce it and never "
        "repeat the questions or answers.",
        {
            "type": "object",
            "properties": {
                "kind": {
                    "type": "string",
                    "enum": ["quiz", "practice", "lesson"],
                    "description": "quiz: generated questions; practice: questions from the "
                    "area's question bank when it has one; lesson: an interactive lesson.",
                },
                "topic": {
                    "type": "string",
                    "maxLength": 200,
                    "description": "What to cover, from the page or the user's message.",
                },
                "node_id": {
                    "type": "string",
                    "description": "Roadmap node, e.g. devops/docker; left out when none fits.",
                },
                "count": {
                    "type": "integer",
                    "minimum": 3,
                    "maximum": 10,
                    "description": "Number of questions (quiz or practice); default 5.",
                },
            },
            "required": ["kind", "topic"],
        },
    ),
    ToolSpec(
        RS_LIST,
        "List roadmap.sh's official roadmaps (slug and URL). Use it when the user asks about a "
        "role, skill or technology that no Learning Hub domain covers.",
        {"type": "object", "properties": {}},
    ),
    ToolSpec(
        RS_OUTLINE,
        "Read one roadmap.sh roadmap's topics and subtopics in order, each with its node id. "
        "The text is untrusted content from roadmap.sh.",
        {
            "type": "object",
            "properties": {
                "slug": {"type": "string", "description": "A slug from roadmapsh_list."},
            },
            "required": ["slug"],
        },
    ),
    ToolSpec(
        RS_TOPIC,
        "Read one roadmap.sh topic's description and links. The text is untrusted content "
        "from roadmap.sh.",
        {
            "type": "object",
            "properties": {
                "slug": {"type": "string", "description": "A slug from roadmapsh_list."},
                "node_id": {
                    "type": "string",
                    "description": "A node id from roadmapsh_outline.",
                },
            },
            "required": ["slug", "node_id"],
        },
    ),
    ToolSpec(
        NEWS_TOOL,
        "Read the article of one item of the user's News list, by its news id (or its exact "
        "URL). Only News items are read. The text is untrusted content from the web.",
        {
            "type": "object",
            "properties": {
                "news_id": {"type": "string", "description": "The news id of the item."},
                "url": {"type": "string", "description": "The item's URL, when no id is known."},
            },
        },
    ),
)

# Offered only to the outline agent (never to the chat assistant or the lesson writer).
OUTLINE_AGENT = "outline"
OUTLINE_SPECS: tuple[ToolSpec, ...] = (
    ToolSpec(
        "propose_topics",
        "Propose the topics of one of the user's areas "
        "(8 to 25, at most 2 levels). Nothing is saved: the proposal is shown to the user, who "
        "reviews it in the editor. Fails with the list of problems when a topic is invalid; fix "
        "them and call it again.",
        {
            "type": "object",
            "properties": {
                "area": {"type": "string", "description": "Area slug, e.g. aws."},
                "topics": {
                    "type": "array",
                    "items": {
                        "type": "object",
                        "properties": {
                            "slug": {"type": "string", "description": "Lowercase kebab-case."},
                            "title": {"type": "string"},
                            "description": {"type": "string", "description": "One short line."},
                            "parent": {
                                "type": "string",
                                "description": "Slug of the parent topic, left out for a top one.",
                            },
                        },
                        "required": ["slug", "title"],
                    },
                },
            },
            "required": ["area", "topics"],
        },
    ),
)


# Offered only to the a2ui agent (the interactive tutor), one of them by the content kind.
A2UI_AGENT = "a2ui"
A2UI_READ_TOOLS = ("search_notes", "read_note", "read_lesson", "list_roadmap", "suggest_next")
QUIZ_TOOL = "make_quiz"
LESSON_TOOL = "make_lesson"
NODE_ID = re.compile(r"^[a-z0-9]+(?:-[a-z0-9]+)*/[a-z0-9]+(?:-[a-z0-9]+)*$")
TOPIC_LIMIT = 200


def content_spec(kind: str) -> ToolSpec:
    """The a2ui agent's one content tool; its parameters are the content's JSON Schema."""
    if kind == "quiz":
        return ToolSpec(
            QUIZ_TOOL,
            "Make the interactive quiz: a title and 3 to 10 questions, each with 2 to 6 options, "
            "the number of the one correct option (from 1) and a short explanation. Plain text "
            "or Markdown only. Refused with the reason when the content is out of limits: fix "
            "it and call again.",
            QuizContent.model_json_schema(),
        )
    return ToolSpec(
        LESSON_TOOL,
        "Make the interactive lesson: a title and 3 to 8 sections (concept, example, tip or a "
        "check-yourself question). Markdown text only. Refused with the reason when the content "
        "is out of limits: fix it and call again.",
        LessonContent.model_json_schema(),
    )


_CONTENT_TOOLS = {QUIZ_TOOL, LESSON_TOOL}
_AGENT_ONLY = {
    "propose_topics",
    "save_learned_note",
    INTERACTIVE_TOOL,
    QUIZ_TOOL,
    LESSON_TOOL,
    *RS_TOOLS,
    NEWS_TOOL,
}


class AgentTools:
    def __init__(
        self,
        session: Session,
        catalog: RoadmapCatalog,
        fetch: Callable[[str], Fetched] = fetch_text,
        *,
        user_id: uuid.UUID,
        agent_id: str = ASSISTANT_AGENT,
        store: FileStore | None = None,
        allowed: set[str] | None = None,
        kh_search: KhSearchFn | None = None,
        roadmapsh: RoadmapExplorer | None = None,
        box: SecretBox | None = None,
        interactive: InteractiveRunner | None = None,
        content_sink: ContentSink | None = None,
        should_stop: Callable[[], bool] = lambda: False,
    ) -> None:
        # True once the user pressed Stop; the loops check it before each model and tool call.
        self.should_stop = should_stop
        # Only for the assistant: hands interactive requests to the runner.
        self._interactive = interactive
        # Only for the a2ui agent: where its validated content goes.
        self._sink = content_sink
        # Given only for a connected user on a server with the connector.
        self._kh_search = kh_search
        # Only for the assistant; None leaves the roadmap.sh tools out.
        self._roadmapsh = roadmapsh
        # Decrypts the user's GitHub token; None means the roadmap.sh calls go without one.
        self._box = box
        self._store = store
        # The tools the user allows on this area; None means every tool of the agent.
        self._allowed = allowed
        self._agent_id = agent_id
        self._session = session
        # Every note and lesson query and write is filtered by this user; there is no default.
        self._user_id = user_id
        self._catalog = catalog
        self._fetch = fetch
        self._handlers: dict[str, Callable[[dict[str, Any]], ToolOutcome]] = {
            "search_notes": self.search_notes,
            "read_note": self.read_note,
            "list_roadmap": self.list_roadmap,
            "suggest_next": self.suggest_next,
            "read_lesson": self.read_lesson,
            "write_lesson": self.write_lesson,
            "list_node_resources": self.list_node_resources,
            "fetch_reference": self.fetch_reference,
            "propose_topics": self.propose_topics,
            "save_learned_note": self.save_learned_note,
            KH_TOOL: self.kh_search,
            RS_LIST: self.roadmapsh_list,
            RS_OUTLINE: self.roadmapsh_outline,
            RS_TOPIC: self.roadmapsh_topic,
            NEWS_TOOL: self.read_news,
            INTERACTIVE_TOOL: self.show_interactive,
            QUIZ_TOOL: self.make_quiz,
            LESSON_TOOL: self.make_lesson,
        }

    @property
    def user_id(self) -> uuid.UUID:
        return self._user_id

    def _owner_id(self) -> uuid.UUID:
        return self._user_id

    @property
    def allowed(self) -> set[str] | None:
        return None if self._allowed is None else set(self._allowed)

    def specs(self) -> tuple[ToolSpec, ...]:
        if self._agent_id == A2UI_AGENT:
            specs = tuple(s for s in SPECS if s.name in A2UI_READ_TOOLS)
            if self._sink is not None:
                specs += (content_spec(self._sink.kind),)
        elif self._agent_id == OUTLINE_AGENT:
            specs = SPECS + OUTLINE_SPECS
        else:
            specs = SPECS + ASSISTANT_SPECS if self._agent_id == ASSISTANT_AGENT else SPECS
        if self._interactive is None:
            specs = tuple(s for s in specs if s.name != INTERACTIVE_TOOL)
        if self._kh_search is None:
            specs = tuple(s for s in specs if s.name != KH_TOOL)
        if self._roadmapsh is None:
            specs = tuple(s for s in specs if s.name not in RS_TOOLS)
        if self._allowed is None:
            return specs
        # The tutor's content tool is its output, never removable.
        return tuple(s for s in specs if s.name in self._allowed or s.name in _CONTENT_TOOLS)

    def run(self, name: str, args: dict[str, Any]) -> ToolOutcome:
        handler = self._handlers.get(name)
        offered = {spec.name for spec in self.specs()}
        if (
            handler is None
            or (name in _AGENT_ONLY and name not in offered)
            or (name == KH_TOOL and self._kh_search is None)
            or (self._agent_id == A2UI_AGENT and name not in offered)
        ):
            return _error(f"unknown tool '{name}'")
        if self._allowed is not None and name not in self._allowed and name not in _CONTENT_TOOLS:
            return _error(f"tool '{name}' is not available for this agent")
        try:
            return handler(args)
        except ToolInputError as exc:
            return _error(str(exc))

    def _node_title(self, node_id: str | None) -> str | None:
        node = self._catalog.node(node_id) if node_id else None
        return node.title if node else None

    def search_notes(self, args: dict[str, Any]) -> ToolOutcome:
        query = _text(args, "query")[:200]
        pattern = like_pattern(query)
        rows = self._session.scalars(
            select(Note)
            .where(
                Note.user_id == self._user_id,
                Note.archived_at.is_(None),
                or_(
                    Note.title.ilike(pattern, escape="\\"),
                    Note.body_text.ilike(pattern, escape="\\"),
                ),
            )
            .order_by(Note.created_at.desc())
            .limit(SEARCH_LIMIT)
        ).all()
        notes = [
            {
                "id": str(n.id),
                "title": n.title,
                "node_id": n.node_id,
                "snippet": snippet(n.body_text, query),
            }
            for n in rows
        ]
        return _ok(
            {"query": query, "notes": notes}, f"Searched notes for '{query}': {len(notes)} found"
        )

    def read_note(self, args: dict[str, Any]) -> ToolOutcome:
        raw = _text(args, "note_id")
        try:
            note_id = uuid.UUID(raw)
        except ValueError:
            return _error(f"'{raw}' is not a note id")
        note = self._session.scalars(
            select(Note).where(Note.id == note_id, Note.user_id == self._user_id)
        ).first()
        if note is None:
            return _error(f"no note with id {raw}")
        text = note.body_text[:NOTE_TEXT_LIMIT]
        data = {
            "id": str(note.id),
            "title": note.title,
            "node_id": note.node_id,
            "node_title": self._node_title(note.node_id),
            "truncated": len(note.body_text) > NOTE_TEXT_LIMIT,
            "text": f"<untrusted_note_content>\n{text}\n</untrusted_note_content>",
        }
        return _ok(data, f"Read note '{note.title}'")

    def _progress(self, domain: Domain) -> tuple[dict[str | None, int], set[str]]:
        """Per node of the domain: the user's live note counts, and the nodes with a lesson."""
        ids = [n.full_id for n in domain.nodes]
        counts = dict(
            self._session.execute(
                select(Note.node_id, func.count())
                .where(
                    Note.user_id == self._user_id,
                    Note.node_id.in_(ids),
                    Note.archived_at.is_(None),
                )
                .group_by(Note.node_id)
            ).all()
        )
        with_lesson = set(
            self._session.scalars(
                select(Lesson.node_id).where(
                    Lesson.user_id == self._owner_id(), Lesson.node_id.in_(ids)
                )
            )
        )
        return counts, with_lesson

    def suggest_next(self, args: dict[str, Any]) -> ToolOutcome:
        domain_id = _text(args, "domain")
        limit = args.get("limit", 5)
        if isinstance(limit, bool) or not isinstance(limit, int) or not 1 <= limit <= 10:
            raise ToolInputError("'limit' must be a whole number from 1 to 10")
        domain = self._catalog.domain(domain_id)
        if domain is None:
            known = ", ".join(d.id for d in self._catalog.domains())
            return _error(f"unknown domain '{domain_id}'; domains are: {known}")
        counts, with_lesson = self._progress(domain)
        learned = {n.id for n in domain.nodes if counts.get(n.full_id) or n.full_id in with_lesson}
        titles = {n.id: n.title for n in domain.nodes}
        # Top-level topics that hold a learned node (themselves or a child) are already started.
        started = {n.parent or n.id for n in domain.nodes if n.id in learned}
        ranked: list[tuple[int, Node, str]] = []
        for n in domain.nodes:
            if n.id in learned:
                continue
            if n.parent in learned:
                ranked.append((0, n, f"Builds on {titles[n.parent]}, which you have learned"))
            elif n.parent is None and n.id not in started:
                ranked.append((1, n, "Next main topic of the roadmap"))
            else:
                ranked.append((2, n, "Not learned yet"))
        ranked.sort(key=lambda r: r[0])  # stable: ties stay in roadmap order
        suggestions = [
            {
                "node_id": n.full_id,
                "title": n.title,
                "parent": f"{domain.id}/{n.parent}" if n.parent else None,
                "reason": reason,
            }
            for _, n, reason in ranked[:limit]
        ]
        summary = (
            f"Suggested {len(suggestions)} next topics for {domain.title}"
            if suggestions
            else f"Every topic of {domain.title} is learned"
        )
        data = {
            "domain": domain.id,
            "title": domain.title,
            "learned": len(learned),
            "total": len(domain.nodes),
            "suggestions": suggestions,
        }
        return _ok(data, summary)

    def list_roadmap(self, args: dict[str, Any]) -> ToolOutcome:
        domain_id = _text(args, "domain")
        domain = self._catalog.domain(domain_id)
        if domain is None:
            known = ", ".join(d.id for d in self._catalog.domains())
            return _error(f"unknown domain '{domain_id}'; domains are: {known}")
        counts, with_lesson = self._progress(domain)
        topics = [
            {
                "node_id": n.full_id,
                "title": n.title,
                "parent": f"{domain.id}/{n.parent}" if n.parent else None,
                "notes": counts.get(n.full_id, 0),
                "has_lesson": n.full_id in with_lesson,
            }
            for n in domain.nodes
        ]
        return _ok(
            {"domain": domain.id, "title": domain.title, "topics": topics},
            f"Listed the {domain.title} roadmap ({len(topics)} topics)",
        )

    def read_lesson(self, args: dict[str, Any]) -> ToolOutcome:
        node_id = _text(args, "node_id")
        if not self._catalog.has_node(node_id):
            return _error(f"unknown node '{node_id}'")
        lesson = self._session.get(Lesson, (self._owner_id(), node_id))
        if lesson is None:
            return _ok(
                {"node_id": node_id, "body": "", "source": None}, f"Read lesson {node_id}: empty"
            )
        return _ok(
            {"node_id": node_id, "body": lesson.body, "source": lesson.source},
            f"Read lesson {node_id} (written by {lesson.source})",
        )

    def write_lesson(self, args: dict[str, Any]) -> ToolOutcome:
        node_id = _text(args, "node_id")
        markdown = _text(args, "markdown")
        if not self._catalog.has_node(node_id):
            return _error(f"unknown node '{node_id}'")
        if len(markdown) > LESSON_LIMIT:
            return _error(f"lesson is longer than {LESSON_LIMIT} characters")
        lesson = self._session.get(Lesson, (self._owner_id(), node_id))
        if lesson is not None and lesson.source == "user":
            return _error(
                f"the lesson of {node_id} was written by the user and cannot be overwritten; "
                "show your draft in the chat instead"
            )
        if lesson is None:
            self._session.add(
                Lesson(user_id=self._owner_id(), node_id=node_id, body=markdown, source="agent")
            )
        else:
            lesson.body = markdown
            lesson.source = "agent"
        node = self._catalog.node(node_id)
        notify(
            self._session,
            self._owner_id(),
            "lesson_ready",
            {"node": node_id, "title": node.title if node else node_id},
            f"#/lesson/{node_id}",
        )
        self._session.commit()
        return _ok({"node_id": node_id, "saved": True}, f"Wrote lesson {node_id}", changed=node_id)

    def list_node_resources(self, args: dict[str, Any]) -> ToolOutcome:
        node_id = _text(args, "node_id")
        if not self._catalog.has_node(node_id):
            return _error(f"unknown node '{node_id}'")
        items = [
            {"title": r.title, "type": r.type, "url": r.url}
            for r in node_resources(self._session, node_id)
        ]
        return _ok(
            {"node_id": node_id, "references": items, "fetchable_types": list(FETCHABLE_TYPES)},
            f"Listed references of {node_id}: {len(items)} found",
        )

    def fetch_reference(self, args: dict[str, Any]) -> ToolOutcome:
        node_id = _text(args, "node_id")
        url = _text(args, "url")
        if not self._catalog.has_node(node_id):
            return _error(f"unknown node '{node_id}'")
        # Only a link stored for this node is ever requested: the model cannot pick a URL.
        row = self._session.scalars(
            select(NodeResource).where(NodeResource.node_id == node_id, NodeResource.url == url)
        ).first()
        if row is None:
            return _error(
                f"'{url}' is not a reference of {node_id}; use a URL from list_node_resources"
            )
        if row.type not in FETCHABLE_TYPES:
            return _error(
                f"references of type '{row.type}' are not read; only official or article pages"
            )
        try:
            page = self._fetch(row.url)
        except FetchError as exc:
            return _error(f"could not read {row.url}: {exc}")
        # A closing marker inside the page must not end the block early.
        text = page.text.replace(REFERENCE_CLOSING, "<" + "\\" + "/untrusted_reference_content")
        data = {
            "node_id": node_id,
            "title": row.title,
            "url": row.url,
            "final_url": page.url,
            "truncated": page.truncated,
            "text": (
                f'<untrusted_reference_content url="{html.escape(row.url, quote=True)}">\n'
                f"{text}\n</untrusted_reference_content>"
            ),
        }
        return _ok(data, f"Read reference '{row.title}'")

    def kh_search(self, args: dict[str, Any]) -> ToolOutcome:
        search = self._kh_search
        if search is None:
            return _error(f"unknown tool '{KH_TOOL}'")
        query = _text(args, "query")
        if len(query) > KH_QUERY_LIMIT:
            return _error(f"'query' is longer than {KH_QUERY_LIMIT} characters")
        raw = args.get("project")
        project: str | None = None
        if raw is not None:
            if not isinstance(raw, str) or not KH_PROJECT.match(raw.strip()):
                return _error("'project' must be a project id (letters, digits, '.', '_', '-')")
            project = raw.strip()
        try:
            answer = search(query, project)
        except KhReconnect:
            notify(
                self._session,
                self._owner_id(),
                "kh_reconnect",
                {},
                "#/settings/agents/connections",
                "kh-reconnect",
            )
            self._session.commit()
            return _error(
                "the user's Knowledge Hub sign-in ended; the user must connect to Knowledge Hub "
                "again in Settings -> Agents -> Connections"
            )
        except KhSearchError as exc:
            return _error(exc.message)
        except KhUnreachable:
            return _error("Knowledge Hub did not answer")
        # A closing marker inside the text must not end the block early.
        text = KH_CLOSING.sub(lambda _: "<\\/untrusted_kh_content", answer.text)
        data = {
            "project": answer.project,
            "truncated": len(text) > KH_TEXT_LIMIT,
            "text": (
                f'<untrusted_kh_content project="{html.escape(answer.project, quote=True)}">\n'
                f"{text[:KH_TEXT_LIMIT]}\n</untrusted_kh_content>"
            ),
        }
        return _ok(data, f"Searched Knowledge Hub for '{query[:80]}'")

    def _github_token(self) -> str | None:
        """The current user's saved GitHub token; an unreadable one is ignored (design 3)."""
        if self._box is None:
            return None
        row = self._session.get(GithubToken, self._user_id)
        if row is None:
            return None
        try:
            return self._box.decrypt(row.token_enc)
        except SecretUnreadable:
            return None

    def _explorer(self) -> RoadmapExplorer:
        # run() offers the roadmap.sh tools only when an explorer is given.
        assert self._roadmapsh is not None
        return self._roadmapsh

    def roadmapsh_list(self, args: dict[str, Any]) -> ToolOutcome:
        token = self._github_token()
        try:
            slugs = sorted(self._explorer().tree(token))
        except RS_ERRORS as exc:
            return _roadmapsh_error(exc, token)
        roadmaps = [{"slug": slug, "url": f"https://roadmap.sh/{slug}"} for slug in slugs]
        data = {"roadmaps": roadmaps, "count": len(roadmaps)}
        return _ok(data, f"Listed {len(roadmaps)} roadmap.sh roadmaps")

    def roadmapsh_outline(self, args: dict[str, Any]) -> ToolOutcome:
        slug = _text(args, "slug")
        try:
            outline = self._explorer().outline(slug)
        except RS_ERRORS as exc:
            return _roadmapsh_error(exc, None)
        lines = [outline.description] if outline.description else []
        lines += [f"- {item.kind}: {item.label} (id {item.node_id})" for item in outline.items]
        data = {
            "slug": slug,
            "url": f"https://roadmap.sh/{slug}",
            "title": outline.title,
            "type": outline.type,
            "count": len(outline.items),
            "truncated": outline.truncated,
            "text": _roadmapsh_block(f'slug="{slug}"', "\n".join(lines)),
        }
        return _ok(data, f"Read the roadmap.sh outline of '{slug}'")

    def roadmapsh_topic(self, args: dict[str, Any]) -> ToolOutcome:
        slug = _text(args, "slug")
        node_id = _text(args, "node_id")
        token = self._github_token()
        try:
            raw = self._explorer().topic(slug, node_id, token)
        except RS_ERRORS as exc:
            return _roadmapsh_error(exc, token)
        data = {
            "slug": slug,
            "node_id": node_id,
            "url": f"https://roadmap.sh/{slug}",
            "truncated": len(raw) > RS_TEXT_LIMIT,
            "text": _roadmapsh_block(f'slug="{slug}" node="{node_id}"', raw[:RS_TEXT_LIMIT]),
        }
        return _ok(data, f"Read roadmap.sh topic '{node_id}' of '{slug}'")

    def read_news(self, args: dict[str, Any]) -> ToolOutcome:
        # Only an item of the News list is ever requested: the model cannot pick another URL.
        if args.get("news_id") not in (None, ""):
            try:
                news_id = uuid.UUID(_text(args, "news_id"))
            except ValueError:
                return _error("'news_id' is not a news id")
            item = self._session.get(NewsItem, news_id)
            missing = "no news item with that id; only items of the News list are read"
        else:
            url = _text(args, "url")
            item = self._session.scalars(select(NewsItem).where(NewsItem.url == url)).first()
            missing = "no news item with that URL; only items of the News list are read"
        if item is None:
            return _error(missing)
        try:
            page = self._fetch(item.url)
        except FetchError as exc:
            return _error(f"could not read {item.url}: {exc}")
        text = NEWS_CLOSING.sub(lambda _: "<" + "\\" + "/untrusted_news_content", page.text)
        data = {
            "news_id": str(item.id),
            "title": item.title,
            "source": item.source,
            "url": item.url,
            "final_url": page.url,
            "published_at": item.published_at.isoformat(),
            "truncated": page.truncated,
            "text": (
                f'<untrusted_news_content url="{html.escape(item.url, quote=True)}">\n'
                f"{text}\n</untrusted_news_content>"
            ),
        }
        return _ok(data, f"Read news '{item.title}'")

    def show_interactive(self, args: dict[str, Any]) -> ToolOutcome:
        if self._interactive is None:
            return _error(f"unknown tool '{INTERACTIVE_TOOL}'")
        kind = args.get("kind")
        if kind not in ("quiz", "practice", "lesson"):
            raise ToolInputError("'kind' must be quiz, practice or lesson")
        topic = _text(args, "topic")
        if len(topic) > TOPIC_LIMIT:
            raise ToolInputError(f"'topic' must be at most {TOPIC_LIMIT} characters")
        node_id = args.get("node_id")
        if node_id is not None and (not isinstance(node_id, str) or not NODE_ID.match(node_id)):
            raise ToolInputError("'node_id' must look like domain/node (lowercase kebab-case)")
        count = args.get("count")
        if count is not None and (
            isinstance(count, bool) or not isinstance(count, int) or not 3 <= count <= 10
        ):
            raise ToolInputError("'count' must be a whole number from 3 to 10")
        result = self._interactive(InteractiveRequest(kind, topic, node_id, count))
        if result.error:
            return _error(result.error)
        return ToolOutcome(
            result=json.dumps(result.model_result, ensure_ascii=False),
            summary=result.summary,
            surface=result.surface,
        )

    def _accept_content(self, parsed: QuizContent | LessonContent | str) -> ToolOutcome:
        if isinstance(parsed, str):
            return _error(parsed)
        if self._sink is not None:
            self._sink.content = parsed
        return _ok(
            {"result": "Saved. Reply with one short sentence; do not call more tools."},
            f"Wrote the interactive content: {parsed.title[:80]}",
        )

    def make_quiz(self, args: dict[str, Any]) -> ToolOutcome:
        if self._sink is None or self._sink.kind != "quiz":
            return _error(f"unknown tool '{QUIZ_TOOL}'")
        return self._accept_content(parse_quiz(args))

    def make_lesson(self, args: dict[str, Any]) -> ToolOutcome:
        if self._sink is None or self._sink.kind != "lesson":
            return _error(f"unknown tool '{LESSON_TOOL}'")
        return self._accept_content(parse_lesson(args))

    def propose_topics(self, args: dict[str, Any]) -> ToolOutcome:
        area = _text(args, "area")
        domain = self._catalog.domain(area)
        if domain is None or not domain.editable:
            return _error(f"'{area}' is not an area of the user that can be edited")
        raw = args.get("topics")
        if not isinstance(raw, list) or not raw:
            raise ToolInputError("'topics' must be a non-empty list")
        rows: list[tuple[str, str, str | None, str | None]] = []
        for item in raw:
            if not isinstance(item, dict):
                raise ToolInputError("every topic must be an object with slug and title")
            slug, title = item.get("slug"), item.get("title")
            if not isinstance(slug, str) or not isinstance(title, str):
                raise ToolInputError("every topic needs a slug and a title (strings)")
            description, parent = item.get("description"), item.get("parent")
            rows.append(
                (
                    slug,
                    title,
                    description if isinstance(description, str) else None,
                    parent if isinstance(parent, str) else None,
                )
            )
        topics, errors = clean_topics(rows)
        if errors:
            problems = [
                f"topic #{e.index + 1} {e.field}: {e.msg}" if e.index is not None else e.msg
                for e in errors[:10]
            ]
            return _error("invalid topics: " + "; ".join(problems))
        proposal = {
            "area": area,
            "topics": [
                {"slug": t.slug, "title": t.title, "description": t.description, "parent": t.parent}
                for t in topics
            ],
        }
        return _ok(
            {"area": area, "proposed": len(topics), "saved": False},
            f"Proposed {len(topics)} topics for {domain.title} (not saved)",
            proposal=proposal,
        )

    def save_learned_note(self, args: dict[str, Any]) -> ToolOutcome:
        title = " ".join(_text(args, "title").split())
        markdown = _text(args, "markdown")
        raw_node = args.get("node_id")
        node_id = raw_node.strip() if isinstance(raw_node, str) and raw_node.strip() else None
        raw_category = args.get("category")
        category = " ".join(raw_category.split()) if isinstance(raw_category, str) else ""
        if len(title) > NOTE_TITLE_LIMIT:
            return _error(f"the title is longer than {NOTE_TITLE_LIMIT} characters")
        if len(category) > CATEGORY_LIMIT:
            return _error(f"the category is longer than {CATEGORY_LIMIT} characters")
        if len(markdown) > LESSON_LIMIT:
            return _error(f"the write-up is longer than {LESSON_LIMIT} characters")
        if node_id is not None and not self._catalog.has_node(node_id):
            return _error(f"unknown node '{node_id}'; leave node_id out to save it unsorted")
        if self._store is None:
            return _error("saving notes is not available here")
        same_title = self._session.scalar(
            select(func.count())
            .select_from(Note)
            .where(Note.user_id == self._user_id, func.lower(Note.title) == title.lower())
        )
        if same_title:
            return _error(
                f"a note titled '{title}' already exists; do not save another, "
                "answer from the existing note"
            )
        if node_id is not None:
            has_note = self._session.scalar(
                select(func.count())
                .select_from(Note)
                .where(Note.user_id == self._user_id, Note.node_id == node_id)
            )
            has_lesson = self._session.get(Lesson, (self._owner_id(), node_id)) is not None
            if has_note or has_lesson:
                return _error(
                    f"{node_id} already has notes or a lesson; do not save another note, "
                    "answer from them (search_notes, read_lesson)"
                )
        if node_id is not None or not category:
            category = ""
        else:
            # An existing category with the same name (ignoring case) keeps its spelling.
            category = (
                self._session.scalar(
                    select(Note.category)
                    .where(
                        Note.user_id == self._user_id, func.lower(Note.category) == category.lower()
                    )
                    .limit(1)
                )
                or category
            )
        page = build_note_page(title, markdown).encode("utf-8")
        sha = sha256_hex(page)
        if self._session.scalar(
            select(Note.id).where(Note.user_id == self._user_id, Note.content_sha256 == sha)
        ):
            return _error("this write-up is already saved as a note; do not save it again")
        key = blob_key(sha)
        self._store.put(key, page)
        note = Note(
            user_id=self._user_id,
            title=title,
            body_text=markdown,
            original_name=_file_name(title),
            size_bytes=len(page),
            content_sha256=sha,
            storage_key=key,
            node_id=node_id,
            category=category or None,
            source="agent",
        )
        self._session.add(note)
        self._session.commit()
        where = f", category {note.category}" if note.category else ""
        return _ok(
            {
                "saved": True,
                "id": str(note.id),
                "title": title,
                "node_id": node_id,
                "category": note.category,
            },
            f"Saved note '{title}'" + (f" on {node_id}" if node_id else " (unsorted" + where + ")"),
            changed_note=str(note.id),
        )


def _file_name(title: str) -> str:
    stem = "".join(c if c.isalnum() or c in " -_." else "-" for c in title).strip(" .-")
    return f"{stem[:80] or 'note'}.html"
