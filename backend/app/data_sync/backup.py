"""Build a backup archive of one user: notes with files, lessons, providers (no keys), agent data.

The archive never holds accounts, sessions, one-time tokens, passwords, API keys or OAuth
secrets: those tables are not read, and the provider rows are built without key columns.
"""

import json
import re
import uuid
import zipfile
from datetime import datetime
from pathlib import Path
from typing import IO, Annotated, Any, Literal

from alembic.config import Config
from alembic.script import ScriptDirectory
from pydantic import BaseModel, ConfigDict, Field
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.db import (
    AgentProvider,
    AgentSetting,
    AIProvider,
    AreaAgentSetting,
    ChatMessage,
    ChatSession,
    ExamAttempt,
    LearningArea,
    LearningField,
    LearningTopic,
    Lesson,
    NodeReview,
    Note,
    Question,
    QuestionAnswer,
    QuestionBank,
    QuestionBookmark,
)
from app.storage import FileStore

FORMAT = 1
MAX_ENTRIES = 20_000
MAX_TOTAL_BYTES = 2 * 1024**3
ALEMBIC_DIR = Path(__file__).resolve().parents[2] / "alembic"
DATA_FILES = {
    "notes": "data/notes.json",
    "lessons": "data/lessons.json",
    "ai_providers": "data/ai_providers.json",
    "agent_providers": "data/agent_providers.json",
    "agent_settings": "data/agent_settings.json",
}
# Entries a restore accepts but does not require (older backups do not have them).
OPTIONAL_FILES = {
    "chat_sessions": "data/chat_sessions.json",
    "learning_fields": "data/learning_fields.json",
    "question_banks": "data/question_banks.json",
    "area_agent_settings": "data/area_agent_settings.json",
    "node_reviews": "data/node_reviews.json",
}
# An answer has no request limit; this bounds what a restore accepts for one message.
MAX_MESSAGE_CHARS = 1_000_000
SHA = re.compile(r"^[0-9a-f]{64}$")
BLOB_KEY = re.compile(
    r"^blobs/([0-9a-f]{2})/([0-9a-f]{64})(\.html|\.htm|\.pdf|\.png|\.jpg|\.webp)$"
)


class Row(BaseModel):
    model_config = ConfigDict(from_attributes=True, extra="ignore")


class NoteRow(Row):
    id: uuid.UUID
    title: str
    body_text: str
    original_name: str
    size_bytes: int = Field(ge=0)
    content_sha256: str = Field(pattern=SHA.pattern)
    storage_key: str = Field(pattern=BLOB_KEY.pattern)
    node_id: str | None = None
    source: str = "import"
    category: str | None = Field(default=None, max_length=40)
    archived_at: datetime | None = None
    created_at: datetime
    updated_at: datetime


class LessonRow(Row):
    node_id: str
    body: str
    source: str
    updated_at: datetime


class ReviewRow(Row):
    node_id: str
    step: int = Field(ge=0, le=4)
    due_at: datetime
    last_reviewed_at: datetime | None = None


class ProviderRow(Row):
    """A provider configuration without any key column."""

    id: uuid.UUID
    name: str
    provider_type: str
    model_name: str
    base_url: str | None = None
    config: dict[str, Any] = Field(default_factory=dict)
    is_active: bool = True
    created_at: datetime
    updated_at: datetime


class AgentProviderRow(Row):
    agent_id: str
    role: str
    provider_id: uuid.UUID
    created_at: datetime
    updated_at: datetime


class AgentSettingRow(Row):
    agent_id: str
    web_search: bool
    disabled_tools: list[str] | None = None
    updated_at: datetime


class AreaAgentSettingRow(Row):
    domain_id: str = Field(max_length=200)
    instructions: str = Field(max_length=100_000)
    tools: list[Annotated[str, Field(max_length=100)]] | None = Field(default=None, max_length=50)
    updated_at: datetime


class ChatStepRow(Row):
    tool: str = Field(max_length=200)
    input: dict[str, Any] = Field(default_factory=dict)
    summary: str = Field(max_length=20_000)


class ChatMessageRow(Row):
    """A stored chat message: text and file names only, never the text of attached files."""

    role: Literal["user", "assistant"]
    content: str = Field(max_length=MAX_MESSAGE_CHARS)
    display: str | None = Field(default=None, max_length=20_000)
    agent_id: str | None = Field(default=None, max_length=100)
    attachments: list[Annotated[str, Field(max_length=255)]] = Field(
        default_factory=list, max_length=5
    )
    steps: list[ChatStepRow] = Field(default_factory=list, max_length=50)
    stopped: bool = False
    provider_name: str | None = Field(default=None, max_length=200)
    model_name: str | None = Field(default=None, max_length=200)
    fallback_used: bool = False
    effort: str | None = Field(default=None, max_length=20)
    created_at: datetime


class ChatSessionRow(Row):
    """A chat session with its messages nested, in order."""

    title: str = Field(min_length=1, max_length=120)
    created_at: datetime
    last_message_at: datetime
    messages: list[ChatMessageRow] = Field(default_factory=list)


class TopicRow(Row):
    slug: str = Field(min_length=1, max_length=60)
    title: str = Field(min_length=1, max_length=80)
    description: str = Field(default="", max_length=300)
    parent_slug: str | None = None
    position: int = Field(ge=0)


class AreaRow(Row):
    slug: str = Field(min_length=2, max_length=40)
    title: str = Field(min_length=1, max_length=60)
    description: str = Field(default="", max_length=200)
    position: int = Field(ge=0)
    topics: list[TopicRow] = Field(default_factory=list, max_length=300)


class FieldRow(Row):
    """A learning field with its areas and their topics nested, in order."""

    title: str = Field(min_length=1, max_length=60)
    position: int = Field(ge=0)
    published: bool = False
    created_at: datetime
    updated_at: datetime
    areas: list[AreaRow] = Field(default_factory=list)


class BankQuestionRow(Row):
    number: int = Field(ge=1)
    topic_slug: str = Field(min_length=1, max_length=60)
    text: str = Field(min_length=1, max_length=2000)
    options: list[Annotated[str, Field(min_length=1, max_length=1000)]] = Field(
        min_length=2, max_length=6
    )
    answer: int = Field(ge=1, le=6)
    critical: bool = False
    image_name: str | None = Field(default=None, max_length=255)
    image_key: str | None = Field(default=None, pattern=BLOB_KEY.pattern)
    explanation: str | None = Field(default=None, max_length=2000)


class BankAnswerRow(Row):
    """The user's last answer to the question with this number."""

    number: int = Field(ge=1)
    last_correct: bool
    last_choice: int | None = Field(default=None, ge=1, le=6)
    times_wrong: int = Field(ge=0)
    answered_at: datetime


class BankAttemptRow(Row):
    """A test; questions and answers are named by question number (ids are new on restore)."""

    question_numbers: list[int]
    answers: dict[str, int] = Field(default_factory=dict)
    started_at: datetime
    deadline: datetime
    submitted_at: datetime | None = None
    score: int | None = None
    passed: bool | None = None
    failed_on_critical: list[int] = Field(default_factory=list)


class BankRow(Row):
    """A question bank of one of the user's areas with its questions, answers and tests."""

    area_slug: str = Field(min_length=2, max_length=40)
    title: str = Field(min_length=1, max_length=200)
    rules: dict[str, Any]
    created_at: datetime
    questions: list[BankQuestionRow] = Field(max_length=2000)
    answers: list[BankAnswerRow] = Field(default_factory=list)
    bookmarks: list[int] = Field(default_factory=list)
    attempts: list[BankAttemptRow] = Field(default_factory=list)


class Manifest(BaseModel):
    format: int
    app_version: str
    migration: str
    created_at: str
    counts: dict[str, int]
    skipped_notes: int = 0


def migration_head() -> str:
    config = Config()
    config.set_main_option("script_location", str(ALEMBIC_DIR))
    head = ScriptDirectory.from_config(config).get_current_head()
    assert head is not None
    return head


def known_migrations() -> set[str]:
    config = Config()
    config.set_main_option("script_location", str(ALEMBIC_DIR))
    return {s.revision for s in ScriptDirectory.from_config(config).walk_revisions()}


def _dump(rows: list[Any], model: type[Row]) -> bytes:
    items = [model.model_validate(row).model_dump(mode="json") for row in rows]
    return json.dumps(items, ensure_ascii=False, indent=1).encode("utf-8")


def _field_rows(session: Session, user_id: uuid.UUID) -> list[FieldRow]:
    """The user's fields with their areas and topics, in order (ids are left out)."""
    fields = list(
        session.scalars(
            select(LearningField)
            .where(LearningField.user_id == user_id)
            .order_by(LearningField.position, LearningField.created_at, LearningField.id)
        )
    )
    areas: dict[uuid.UUID, list[LearningArea]] = {f.id: [] for f in fields}
    topics: dict[uuid.UUID, list[LearningTopic]] = {}
    for area in session.scalars(
        select(LearningArea)
        .where(LearningArea.field_id.in_(list(areas)))
        .order_by(LearningArea.position, LearningArea.slug)
    ):
        areas[area.field_id].append(area)
        topics[area.id] = []
    for topic in session.scalars(
        select(LearningTopic)
        .where(LearningTopic.area_id.in_(list(topics)))
        .order_by(LearningTopic.area_id, LearningTopic.position)
    ):
        topics[topic.area_id].append(topic)
    return [
        FieldRow(
            title=f.title,
            position=f.position,
            published=f.published,
            created_at=f.created_at,
            updated_at=f.updated_at,
            areas=[
                AreaRow(
                    slug=a.slug,
                    title=a.title,
                    description=a.description,
                    position=a.position,
                    topics=[TopicRow.model_validate(t) for t in topics[a.id]],
                )
                for a in areas[f.id]
            ],
        )
        for f in fields
    ]


def _bank_rows(session: Session, user_id: uuid.UUID) -> list[BankRow]:
    """The banks of the user's own areas with their questions, the user's answers and tests."""
    banks = list(
        session.scalars(
            select(QuestionBank)
            .join(LearningArea, LearningArea.id == QuestionBank.area_id)
            .join(LearningField, LearningField.id == LearningArea.field_id)
            .where(LearningField.user_id == user_id)
            .order_by(QuestionBank.created_at, QuestionBank.id)
        )
    )
    rows: list[BankRow] = []
    for bank in banks:
        area = session.get(LearningArea, bank.area_id)
        assert area is not None
        questions = list(
            session.scalars(
                select(Question).where(Question.bank_id == bank.id).order_by(Question.number)
            )
        )
        number_of = {q.id: q.number for q in questions}
        id_of = {str(q.id): q.number for q in questions}
        answers = [
            BankAnswerRow(
                number=number_of[a.question_id],
                last_correct=a.last_correct,
                last_choice=a.last_choice,
                times_wrong=a.times_wrong,
                answered_at=a.answered_at,
            )
            for a in session.scalars(
                select(QuestionAnswer).where(
                    QuestionAnswer.user_id == user_id,
                    QuestionAnswer.question_id.in_(list(number_of)),
                )
            )
        ]
        bookmarks = sorted(
            number_of[qid]
            for qid in session.scalars(
                select(QuestionBookmark.question_id).where(
                    QuestionBookmark.user_id == user_id,
                    QuestionBookmark.question_id.in_(list(number_of)),
                )
            )
        )
        attempts = [
            BankAttemptRow(
                question_numbers=[id_of[i] for i in e.question_ids if i in id_of],
                answers={str(id_of[k]): v for k, v in e.answers.items() if k in id_of},
                started_at=e.started_at,
                deadline=e.deadline,
                submitted_at=e.submitted_at,
                score=e.score,
                passed=e.passed,
                failed_on_critical=list(e.failed_on_critical),
            )
            for e in session.scalars(
                select(ExamAttempt)
                .where(ExamAttempt.user_id == user_id, ExamAttempt.bank_id == bank.id)
                .order_by(ExamAttempt.started_at, ExamAttempt.id)
            )
        ]
        rows.append(
            BankRow(
                area_slug=area.slug,
                title=bank.title,
                rules=bank.rules,
                created_at=bank.created_at,
                questions=[BankQuestionRow.model_validate(q) for q in questions],
                answers=answers,
                bookmarks=bookmarks,
                attempts=attempts,
            )
        )
    return rows


def build_backup(
    session: Session,
    user_id: uuid.UUID,
    store: FileStore,
    app_version: str,
    now: datetime,
    out: IO[bytes],
) -> dict[str, int]:
    """Write the archive of ``user_id``'s data to ``out``; return the counts."""
    notes = list(
        session.scalars(
            select(Note).where(Note.user_id == user_id).order_by(Note.created_at, Note.id)
        )
    )
    lessons = list(
        session.scalars(select(Lesson).where(Lesson.user_id == user_id).order_by(Lesson.node_id))
    )
    reviews = list(
        session.scalars(
            select(NodeReview).where(NodeReview.user_id == user_id).order_by(NodeReview.node_id)
        )
    )
    providers = list(
        session.scalars(
            select(AIProvider).where(AIProvider.user_id == user_id).order_by(AIProvider.name)
        )
    )
    assignments = list(
        session.scalars(
            select(AgentProvider)
            .where(AgentProvider.user_id == user_id)
            .order_by(AgentProvider.agent_id, AgentProvider.role)
        )
    )
    switches = list(
        session.scalars(
            select(AgentSetting)
            .where(AgentSetting.user_id == user_id)
            .order_by(AgentSetting.agent_id)
        )
    )
    area_settings = list(
        session.scalars(
            select(AreaAgentSetting)
            .where(AreaAgentSetting.user_id == user_id)
            .order_by(AreaAgentSetting.domain_id)
        )
    )
    chats = list(
        session.scalars(
            select(ChatSession)
            .where(ChatSession.user_id == user_id)
            .order_by(ChatSession.created_at, ChatSession.id)
        )
    )
    chat_messages: dict[uuid.UUID, list[ChatMessage]] = {chat.id: [] for chat in chats}
    for message in session.scalars(
        select(ChatMessage)
        .join(ChatSession, ChatSession.id == ChatMessage.session_id)
        .where(ChatSession.user_id == user_id)
        .order_by(ChatMessage.session_id, ChatMessage.position)
    ):
        chat_messages[message.session_id].append(message)
    chat_rows = [
        ChatSessionRow(
            title=chat.title,
            created_at=chat.created_at,
            last_message_at=chat.last_message_at,
            messages=[ChatMessageRow.model_validate(m) for m in chat_messages[chat.id]],
        )
        for chat in chats
    ]
    field_rows = _field_rows(session, user_id)
    bank_rows = _bank_rows(session, user_id)
    with zipfile.ZipFile(out, "w", zipfile.ZIP_DEFLATED) as archive:
        written: set[str] = set()
        kept: list[Note] = []
        for note in notes:
            if note.storage_key not in written:
                try:
                    data = store.get(note.storage_key)
                except FileNotFoundError:
                    # A note without its file cannot be restored: leave the row out too.
                    continue
                archive.writestr(f"files/{note.storage_key}", data)
                written.add(note.storage_key)
            kept.append(note)
        for bank in bank_rows:
            for question in bank.questions:
                key = question.image_key
                if key is None or key in written:
                    continue
                try:
                    archive.writestr(f"files/{key}", store.get(key))
                except FileNotFoundError:
                    question.image_key = None  # the image is gone: keep the question without it
                    continue
                written.add(key)
        skipped = len(notes) - len(kept)
        files = len(written)
        counts = {
            "notes": len(kept),
            "files": files,
            "lessons": len(lessons),
            "providers": len(providers),
            "agent_providers": len(assignments),
            "agent_settings": len(switches),
            "area_agent_settings": len(area_settings),
            "chat_sessions": len(chat_rows),
            "chat_messages": sum(len(c.messages) for c in chat_rows),
            "learning_fields": len(field_rows),
            "learning_areas": sum(len(f.areas) for f in field_rows),
            "learning_topics": sum(len(a.topics) for f in field_rows for a in f.areas),
        }
        if reviews:  # counts of users without reviews stay as they were
            counts["node_reviews"] = len(reviews)
        if bank_rows:  # older counts stay as they were for users without banks
            counts |= {
                "question_banks": len(bank_rows),
                "questions": sum(len(b.questions) for b in bank_rows),
                "question_answers": sum(len(b.answers) for b in bank_rows),
                "exam_attempts": sum(len(b.attempts) for b in bank_rows),
            }
        manifest = {
            "format": FORMAT,
            "app_version": app_version,
            "migration": migration_head(),
            "created_at": now.isoformat(),
            "counts": counts,
            "skipped_notes": skipped,
        }
        archive.writestr("manifest.json", json.dumps(manifest, indent=1))
        dumps = {
            "notes": _dump(kept, NoteRow),
            "lessons": _dump(lessons, LessonRow),
            "ai_providers": _dump(providers, ProviderRow),
            "agent_providers": _dump(assignments, AgentProviderRow),
            "agent_settings": _dump(switches, AgentSettingRow),
        }
        for name, payload in dumps.items():
            archive.writestr(DATA_FILES[name], payload)
        archive.writestr(OPTIONAL_FILES["node_reviews"], _dump(reviews, ReviewRow))
        archive.writestr(
            OPTIONAL_FILES["area_agent_settings"], _dump(area_settings, AreaAgentSettingRow)
        )
        archive.writestr(
            OPTIONAL_FILES["chat_sessions"],
            json.dumps(
                [c.model_dump(mode="json") for c in chat_rows], ensure_ascii=False, indent=1
            ).encode("utf-8"),
        )
        archive.writestr(
            OPTIONAL_FILES["learning_fields"],
            json.dumps(
                [f.model_dump(mode="json") for f in field_rows], ensure_ascii=False, indent=1
            ).encode("utf-8"),
        )
        archive.writestr(
            OPTIONAL_FILES["question_banks"],
            json.dumps(
                [b.model_dump(mode="json") for b in bank_rows], ensure_ascii=False, indent=1
            ).encode("utf-8"),
        )
    return counts
