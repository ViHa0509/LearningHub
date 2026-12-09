import uuid
from collections.abc import Iterator
from datetime import date, datetime
from typing import Any

from fastapi import Request
from sqlalchemy import (
    JSON,
    BigInteger,
    Boolean,
    Date,
    DateTime,
    Engine,
    ForeignKey,
    Index,
    Integer,
    String,
    Text,
    UniqueConstraint,
    create_engine,
    func,
)
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.orm import DeclarativeBase, Mapped, Session, mapped_column, sessionmaker
from sqlalchemy.pool import NullPool


class Base(DeclarativeBase):
    pass


def user_fk(*, primary_key: bool = False) -> Mapped[uuid.UUID]:
    """The owner of a row of personal data; deleting the user deletes the row."""
    return mapped_column(
        ForeignKey("users.id", ondelete="CASCADE"), primary_key=primary_key, nullable=False
    )


class Note(Base):
    __tablename__ = "notes"
    __table_args__ = (UniqueConstraint("user_id", "content_sha256", name="uq_notes_user_sha"),)

    id: Mapped[uuid.UUID] = mapped_column(primary_key=True, default=uuid.uuid4)
    user_id: Mapped[uuid.UUID] = user_fk()
    title: Mapped[str] = mapped_column(Text)
    body_text: Mapped[str] = mapped_column(Text)
    original_name: Mapped[str] = mapped_column(Text)
    size_bytes: Mapped[int] = mapped_column(BigInteger)
    content_sha256: Mapped[str] = mapped_column(String(64))
    storage_key: Mapped[str] = mapped_column(Text)
    node_id: Mapped[str | None] = mapped_column(Text, index=True)
    # "import" for an uploaded page, "agent" for a note the assistant saved.
    source: Mapped[str] = mapped_column(Text, server_default="import", default="import")
    # Groups the note inside Unsorted; kept but not shown while the note is linked to a node.
    category: Mapped[str | None] = mapped_column(Text, nullable=True)
    archived_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), onupdate=func.now()
    )


class Lesson(Base):
    """Markdown lesson text for one roadmap node; at most one per user and node."""

    __tablename__ = "lessons"

    user_id: Mapped[uuid.UUID] = user_fk(primary_key=True)
    node_id: Mapped[str] = mapped_column(Text, primary_key=True)
    body: Mapped[str] = mapped_column(Text)
    source: Mapped[str] = mapped_column(Text)
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), onupdate=func.now()
    )


class NodeReview(Base):
    """Spaced-review state of one roadmap node for one user."""

    __tablename__ = "node_reviews"

    user_id: Mapped[uuid.UUID] = user_fk(primary_key=True)
    node_id: Mapped[str] = mapped_column(Text, primary_key=True)
    step: Mapped[int] = mapped_column(Integer, default=0, server_default="0")
    due_at: Mapped[datetime] = mapped_column(DateTime(timezone=True))
    last_reviewed_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))


class AIProvider(Base):
    """A named provider configuration; the key is stored encrypted (SecretBox)."""

    __tablename__ = "ai_providers"
    __table_args__ = (UniqueConstraint("user_id", "name", name="uq_ai_providers_user_name"),)

    id: Mapped[uuid.UUID] = mapped_column(primary_key=True, default=uuid.uuid4)
    user_id: Mapped[uuid.UUID] = user_fk()
    name: Mapped[str] = mapped_column(Text)
    provider_type: Mapped[str] = mapped_column(Text)
    model_name: Mapped[str] = mapped_column(Text)
    api_key_enc: Mapped[str | None] = mapped_column(Text)
    key_hint: Mapped[str | None] = mapped_column(Text)
    key_kind: Mapped[str | None] = mapped_column(Text)
    base_url: Mapped[str | None] = mapped_column(Text)
    config: Mapped[dict[str, Any]] = mapped_column(JSONB, default=dict)
    is_active: Mapped[bool] = mapped_column(Boolean, default=True)
    # Shared with every signed-in user (admin only, never Claude Code); private by default.
    shared: Mapped[bool] = mapped_column(Boolean, default=False, server_default="false")
    last_test_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    last_test_status: Mapped[str | None] = mapped_column(Text)
    last_test_message: Mapped[str | None] = mapped_column(Text)
    last_test_latency_ms: Mapped[int | None] = mapped_column(Integer)
    last_success_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), onupdate=func.now()
    )


class AgentProvider(Base):
    """An agent's primary or fallback provider; agents themselves are defined in code."""

    __tablename__ = "agent_providers"

    user_id: Mapped[uuid.UUID] = user_fk(primary_key=True)
    agent_id: Mapped[str] = mapped_column(Text, primary_key=True)
    role: Mapped[str] = mapped_column(Text, primary_key=True)
    provider_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("ai_providers.id", ondelete="RESTRICT")
    )
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), onupdate=func.now()
    )


class SharedUsage(Base):
    """Agent requests one user ran on shared configurations on one UTC day."""

    __tablename__ = "shared_usage"

    user_id: Mapped[uuid.UUID] = user_fk(primary_key=True)
    day: Mapped[date] = mapped_column(Date, primary_key=True)
    runs: Mapped[int] = mapped_column(Integer)


class AgentSetting(Base):
    """Per-agent switches (Internet search); an agent without a row has the defaults."""

    __tablename__ = "agent_settings"

    user_id: Mapped[uuid.UUID] = user_fk(primary_key=True)
    agent_id: Mapped[str] = mapped_column(Text, primary_key=True)
    web_search: Mapped[bool] = mapped_column(Boolean, default=False, server_default="false")
    # Tools the user removed from the agent; null or empty = all attached.
    disabled_tools: Mapped[list[str] | None] = mapped_column(JSON, nullable=True)
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), onupdate=func.now()
    )


class AreaAgentSetting(Base):
    """The user's extra instructions and allowed tools for one area (``tools`` null = all)."""

    __tablename__ = "area_agent_settings"

    user_id: Mapped[uuid.UUID] = user_fk(primary_key=True)
    domain_id: Mapped[str] = mapped_column(Text, primary_key=True)
    instructions: Mapped[str] = mapped_column(Text, default="", server_default="")
    tools: Mapped[list[str] | None] = mapped_column(JSON, nullable=True)
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), onupdate=func.now()
    )


class KhConnection(Base):
    """A user's Knowledge Hub sign-in: a pending device sign-in or a connected account.

    The device code, PKCE verifier and refresh token are SecretBox-encrypted; no access token
    is stored. The device fields are cleared once the sign-in succeeded.
    """

    __tablename__ = "kh_connections"

    user_id: Mapped[uuid.UUID] = user_fk(primary_key=True)
    status: Mapped[str] = mapped_column(Text)  # pending | connected
    device_code_enc: Mapped[str | None] = mapped_column(Text, nullable=True)
    verifier_enc: Mapped[str | None] = mapped_column(Text, nullable=True)
    user_code: Mapped[str | None] = mapped_column(Text, nullable=True)
    verification_uri: Mapped[str | None] = mapped_column(Text, nullable=True)
    verification_uri_complete: Mapped[str | None] = mapped_column(Text, nullable=True)
    interval: Mapped[int | None] = mapped_column(Integer, nullable=True)
    expires_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    last_poll_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    refresh_token_enc: Mapped[str | None] = mapped_column(Text, nullable=True)
    kh_email: Mapped[str | None] = mapped_column(Text, nullable=True)
    personal_project: Mapped[str | None] = mapped_column(Text, nullable=True)
    connected_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)


class GithubToken(Base):
    """A user's optional GitHub token (SecretBox-encrypted); only ``token_hint`` is shown."""

    __tablename__ = "github_tokens"

    user_id: Mapped[uuid.UUID] = user_fk(primary_key=True)
    token_enc: Mapped[str] = mapped_column(Text)
    token_hint: Mapped[str] = mapped_column(Text)
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), onupdate=func.now()
    )


class AppSetting(Base):
    """A setting saved in the app; ``secret_enc`` holds a SecretBox-encrypted secret."""

    __tablename__ = "app_settings"

    key: Mapped[str] = mapped_column(Text, primary_key=True)
    value: Mapped[dict[str, Any]] = mapped_column(
        JSONB, default=dict, server_default="{}", nullable=False
    )
    secret_enc: Mapped[str | None] = mapped_column(Text, nullable=True)
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), onupdate=func.now()
    )


class SyncKey(Base):
    """The key that lets another copy upload data; only its SHA-256 hash is stored."""

    __tablename__ = "sync_keys"

    id: Mapped[uuid.UUID] = mapped_column(primary_key=True, default=uuid.uuid4)
    user_id: Mapped[uuid.UUID] = user_fk()
    token_hash: Mapped[str] = mapped_column(Text, unique=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
    expires_at: Mapped[datetime] = mapped_column(DateTime(timezone=True))


class SyncUpload(Base):
    """A backup being uploaded in parts (a sync from another copy, or a browser restore).

    The parts live in the file store under ``uploads/<id>/<index>``; ``part_sizes`` maps each
    stored index to its size in bytes.
    """

    __tablename__ = "sync_uploads"

    id: Mapped[uuid.UUID] = mapped_column(primary_key=True, default=uuid.uuid4)
    user_id: Mapped[uuid.UUID] = user_fk()
    kind: Mapped[str] = mapped_column(Text)  # "sync" or "restore"
    part_sizes: Mapped[dict[str, int]] = mapped_column(
        JSONB, default=dict, server_default="{}", nullable=False
    )
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())


class ChatSession(Base):
    """One conversation with the agent. ``last_message_at`` orders the history list; a rename
    does not touch it."""

    __tablename__ = "chat_sessions"
    __table_args__ = (Index("ix_chat_sessions_user_last", "user_id", "last_message_at"),)

    id: Mapped[uuid.UUID] = mapped_column(primary_key=True, default=uuid.uuid4)
    user_id: Mapped[uuid.UUID] = user_fk()
    title: Mapped[str] = mapped_column(Text)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
    last_message_at: Mapped[datetime] = mapped_column(DateTime(timezone=True))


class ChatMessage(Base):
    """A stored message of a chat session. It has no ``user_id``: it is always reached through
    its session, which is loaded for the current user first.

    ``content`` is the text sent to the model as history; ``display`` is what the user typed
    (null for answers). ``attachments`` holds file names only, never their text.
    """

    __tablename__ = "chat_messages"
    __table_args__ = (UniqueConstraint("session_id", "position"),)

    id: Mapped[uuid.UUID] = mapped_column(primary_key=True, default=uuid.uuid4)
    session_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("chat_sessions.id", ondelete="CASCADE"), nullable=False
    )
    position: Mapped[int] = mapped_column(Integer)
    role: Mapped[str] = mapped_column(Text)  # "user" or "assistant"
    content: Mapped[str] = mapped_column(Text)
    display: Mapped[str | None] = mapped_column(Text, nullable=True)
    agent_id: Mapped[str | None] = mapped_column(Text, nullable=True)
    attachments: Mapped[list[str]] = mapped_column(
        JSONB, default=list, server_default="[]", nullable=False
    )
    steps: Mapped[list[dict[str, Any]]] = mapped_column(
        JSONB, default=list, server_default="[]", nullable=False
    )
    stopped: Mapped[bool] = mapped_column(Boolean, default=False, server_default="false")
    provider_name: Mapped[str | None] = mapped_column(Text, nullable=True)
    model_name: Mapped[str | None] = mapped_column(Text, nullable=True)
    fallback_used: Mapped[bool] = mapped_column(Boolean, default=False, server_default="false")
    effort: Mapped[str | None] = mapped_column(Text, nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())


class Notification(Base):
    """An in-app notification (change notifications). ``params`` holds plain values the client
    puts into the text of ``kind``; ``link`` is an in-app hash route; ``dedupe_key`` makes a
    notification at most once per user and key."""

    __tablename__ = "notifications"

    id: Mapped[uuid.UUID] = mapped_column(primary_key=True, default=uuid.uuid4)
    user_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("users.id", ondelete="CASCADE"), nullable=False
    )
    kind: Mapped[str] = mapped_column(Text)
    params: Mapped[dict[str, Any]] = mapped_column(JSONB, default=dict, server_default="{}")
    link: Mapped[str] = mapped_column(Text)
    dedupe_key: Mapped[str | None] = mapped_column(Text, nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
    read_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)


class AgentRun(Base):
    """A running agent chat request (change agent-stop). The row lives only while the request
    runs; ``stop_requested_at`` is set by the user's Stop and read by the agent loop."""

    __tablename__ = "agent_runs"

    id: Mapped[uuid.UUID] = mapped_column(primary_key=True)
    user_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True
    )
    started_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
    stop_requested_at: Mapped[datetime | None] = mapped_column(
        DateTime(timezone=True), nullable=True
    )


class A2uiSurface(Base):
    """An interactive A2UI surface of a chat answer (change a2ui-chat-agent).

    ``messages`` are the A2UI v0.9 messages as first sent to the browser: they never hold an
    answer. ``answer_key`` stays on the server ({question_id: {answer, explanation, options,
    bank_question_id}}); ``answers`` holds the graded answers ({question_id: {choice, correct}}).
    ``message_id`` is the assistant message it came with, set in the same commit as the turn.
    """

    __tablename__ = "a2ui_surfaces"

    id: Mapped[uuid.UUID] = mapped_column(primary_key=True, default=uuid.uuid4)
    user_id: Mapped[uuid.UUID] = user_fk()
    message_id: Mapped[uuid.UUID | None] = mapped_column(
        ForeignKey("chat_messages.id", ondelete="CASCADE"), nullable=True, index=True
    )
    kind: Mapped[str] = mapped_column(Text)  # "quiz", "practice" or "lesson"
    title: Mapped[str] = mapped_column(Text)
    messages: Mapped[list[dict[str, Any]]] = mapped_column(JSONB)
    answer_key: Mapped[dict[str, Any]] = mapped_column(JSONB)
    answers: Mapped[dict[str, Any]] = mapped_column(
        JSONB, default=dict, server_default="{}", nullable=False
    )
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())

    __table_args__ = (Index("ix_a2ui_surfaces_user_id", "user_id"),)


class LearningField(Base):
    """A field of learning (for example "Cloud") owned by a user; the admin may publish it.

    Its areas and topics are owned through it, like chat messages through their session.
    """

    __tablename__ = "learning_fields"

    id: Mapped[uuid.UUID] = mapped_column(primary_key=True, default=uuid.uuid4)
    user_id: Mapped[uuid.UUID] = user_fk()
    title: Mapped[str] = mapped_column(Text)
    position: Mapped[int] = mapped_column(Integer, default=0, server_default="0")
    published: Mapped[bool] = mapped_column(Boolean, default=False, server_default="false")
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), onupdate=func.now()
    )


class LearningArea(Base):
    """An area of a field: a domain like the built-in roadmaps. The slug is global (node ids are
    ``<slug>/<topic slug>``) and never changes."""

    __tablename__ = "learning_areas"

    id: Mapped[uuid.UUID] = mapped_column(primary_key=True, default=uuid.uuid4)
    field_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("learning_fields.id", ondelete="CASCADE"), index=True
    )
    slug: Mapped[str] = mapped_column(Text, unique=True)
    title: Mapped[str] = mapped_column(Text)
    description: Mapped[str] = mapped_column(Text, default="", server_default="")
    position: Mapped[int] = mapped_column(Integer, default=0, server_default="0")


class LearningTopic(Base):
    """A topic of an area; ``parent_slug`` names another topic of the same area."""

    __tablename__ = "learning_topics"
    __table_args__ = (UniqueConstraint("area_id", "slug", name="uq_learning_topics_area_slug"),)

    id: Mapped[uuid.UUID] = mapped_column(primary_key=True, default=uuid.uuid4)
    area_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("learning_areas.id", ondelete="CASCADE"), index=True
    )
    slug: Mapped[str] = mapped_column(Text)
    title: Mapped[str] = mapped_column(Text)
    description: Mapped[str] = mapped_column(Text, default="", server_default="")
    parent_slug: Mapped[str | None] = mapped_column(Text, nullable=True)
    position: Mapped[int] = mapped_column(Integer, default=0, server_default="0")


class QuestionBank(Base):
    """A question bank of an area (change practice-exams); visible like its area."""

    __tablename__ = "question_banks"

    id: Mapped[uuid.UUID] = mapped_column(primary_key=True, default=uuid.uuid4)
    area_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("learning_areas.id", ondelete="CASCADE"), index=True
    )
    title: Mapped[str] = mapped_column(Text)
    rules: Mapped[dict[str, Any]] = mapped_column(JSONB)
    question_count: Mapped[int] = mapped_column(Integer)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())


class Question(Base):
    """A question of a bank. ``answer`` is 1-based and never leaves the server before a test
    is finished; ``image_key`` is a content-addressed key of the file store."""

    __tablename__ = "questions"
    __table_args__ = (UniqueConstraint("bank_id", "number", name="uq_questions_bank_number"),)

    id: Mapped[uuid.UUID] = mapped_column(primary_key=True, default=uuid.uuid4)
    bank_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("question_banks.id", ondelete="CASCADE"), index=True
    )
    number: Mapped[int] = mapped_column(Integer)
    topic_slug: Mapped[str] = mapped_column(Text)
    text: Mapped[str] = mapped_column(Text)
    options: Mapped[list[str]] = mapped_column(JSONB)
    answer: Mapped[int] = mapped_column(Integer)
    critical: Mapped[bool] = mapped_column(Boolean, default=False, server_default="false")
    # The file name the bank file gave; the picture itself may be added later (image_key).
    image_name: Mapped[str | None] = mapped_column(Text, nullable=True)
    image_key: Mapped[str | None] = mapped_column(Text, nullable=True, index=True)
    explanation: Mapped[str | None] = mapped_column(Text, nullable=True)


class QuestionAnswer(Base):
    """The last practice or test answer of a user to a question."""

    __tablename__ = "question_answers"

    user_id: Mapped[uuid.UUID] = user_fk(primary_key=True)
    question_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("questions.id", ondelete="CASCADE"), primary_key=True
    )
    last_correct: Mapped[bool] = mapped_column(Boolean)
    times_wrong: Mapped[int] = mapped_column(Integer, default=0, server_default="0")
    # The option chosen last (1-based); None before 0018 and for a test question left blank.
    last_choice: Mapped[int | None] = mapped_column(Integer, nullable=True)
    answered_at: Mapped[datetime] = mapped_column(DateTime(timezone=True))


class QuestionBookmark(Base):
    """A question the user marked to come back to."""

    __tablename__ = "question_bookmarks"

    user_id: Mapped[uuid.UUID] = user_fk(primary_key=True)
    question_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("questions.id", ondelete="CASCADE"), primary_key=True, index=True
    )
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())


class ExamAttempt(Base):
    """A mock test: the drawn question ids in order, the answers ``{question id: choice}`` and,
    once submitted, the result."""

    __tablename__ = "exam_attempts"
    __table_args__ = (Index("ix_exam_attempts_user_bank", "user_id", "bank_id"),)

    id: Mapped[uuid.UUID] = mapped_column(primary_key=True, default=uuid.uuid4)
    user_id: Mapped[uuid.UUID] = user_fk()
    bank_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("question_banks.id", ondelete="CASCADE"), index=True
    )
    question_ids: Mapped[list[str]] = mapped_column(JSONB)
    answers: Mapped[dict[str, int]] = mapped_column(
        JSONB, default=dict, server_default="{}", nullable=False
    )
    started_at: Mapped[datetime] = mapped_column(DateTime(timezone=True))
    deadline: Mapped[datetime] = mapped_column(DateTime(timezone=True))
    submitted_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    score: Mapped[int | None] = mapped_column(Integer, nullable=True)
    passed: Mapped[bool | None] = mapped_column(Boolean, nullable=True)
    failed_on_critical: Mapped[list[int]] = mapped_column(
        JSONB, default=list, server_default="[]", nullable=False
    )


class NodeResource(Base):
    """A reference link of one roadmap node, synced from a source at a pinned commit."""

    __tablename__ = "node_resources"
    __table_args__ = (UniqueConstraint("node_id", "url", name="uq_node_resources_node_url"),)

    id: Mapped[uuid.UUID] = mapped_column(primary_key=True, default=uuid.uuid4)
    node_id: Mapped[str] = mapped_column(Text, index=True)
    url: Mapped[str] = mapped_column(Text)
    title: Mapped[str] = mapped_column(Text)
    type: Mapped[str] = mapped_column(Text)
    source: Mapped[str] = mapped_column(Text)
    source_ref: Mapped[str] = mapped_column(Text)
    commit: Mapped[str] = mapped_column(Text)
    fetched_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())


class NewsItem(Base):
    """One news item from a configured feed; stored once per URL, never the full article."""

    __tablename__ = "news_items"
    __table_args__ = (UniqueConstraint("url", name="uq_news_items_url"),)

    id: Mapped[uuid.UUID] = mapped_column(primary_key=True, default=uuid.uuid4)
    source: Mapped[str] = mapped_column(Text)
    title: Mapped[str] = mapped_column(Text)
    url: Mapped[str] = mapped_column(Text)
    published_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), index=True)
    summary: Mapped[str] = mapped_column(Text)
    fetched_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())


class User(Base):
    """An account: the admin (at most one) or a member. The email is stored lower-case.

    ``placeholder`` marks the no-login admin row made by the migration (or by running without
    a login) to own data until the first real admin signs up and takes it over.
    """

    __tablename__ = "users"

    id: Mapped[uuid.UUID] = mapped_column(primary_key=True, default=uuid.uuid4)
    email: Mapped[str] = mapped_column(Text, unique=True)
    email_verified_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    display_name: Mapped[str | None] = mapped_column(Text)
    bio: Mapped[str | None] = mapped_column(Text)
    avatar_key: Mapped[str | None] = mapped_column(Text)
    # None for an account that only signs in with GitHub, Google or magic links.
    password_hash: Mapped[str | None] = mapped_column(Text)
    # "admin" or "member"; always set by the code that creates the user.
    role: Mapped[str] = mapped_column(Text, server_default="member")
    disabled_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    placeholder: Mapped[bool] = mapped_column(Boolean, default=False, server_default="false")
    preferences: Mapped[dict[str, Any]] = mapped_column(JSONB, default=dict)
    # IANA name chosen by the user for showing times; None until chosen.
    timezone: Mapped[str | None] = mapped_column(Text)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())


class OAuthAccount(Base):
    """A GitHub or Google identity linked to a user."""

    __tablename__ = "oauth_accounts"
    __table_args__ = (
        UniqueConstraint("provider", "provider_user_id", name="uq_oauth_accounts_provider_user"),
    )

    id: Mapped[uuid.UUID] = mapped_column(primary_key=True, default=uuid.uuid4)
    user_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"))
    provider: Mapped[str] = mapped_column(Text)
    provider_user_id: Mapped[str] = mapped_column(Text)
    email: Mapped[str | None] = mapped_column(Text)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())


class OAuthPending(Base):
    """A started GitHub or Google sign-in. Only the SHA-256 hash of the browser's key is stored,
    and the PKCE verifier is SecretBox-encrypted."""

    __tablename__ = "oauth_pending"

    key_hash: Mapped[str] = mapped_column(String(64), primary_key=True)
    provider: Mapped[str] = mapped_column(Text)
    state: Mapped[str] = mapped_column(Text)
    verifier_enc: Mapped[str] = mapped_column(Text)
    next: Mapped[str] = mapped_column(Text)
    # Set when a signed-in user started linking an identity (not a sign-in).
    link_user_id: Mapped[uuid.UUID | None] = mapped_column(
        ForeignKey("users.id", ondelete="CASCADE"), nullable=True
    )
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True))
    expires_at: Mapped[datetime] = mapped_column(DateTime(timezone=True))


class UserSession(Base):
    """A signed-in browser. Only the SHA-256 hash of the cookie token is stored."""

    __tablename__ = "sessions"

    id: Mapped[uuid.UUID] = mapped_column(primary_key=True, default=uuid.uuid4)
    user_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("users.id", ondelete="CASCADE"), index=True
    )
    token_hash: Mapped[str] = mapped_column(String(64), unique=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
    last_seen_at: Mapped[datetime] = mapped_column(DateTime(timezone=True))
    expires_at: Mapped[datetime] = mapped_column(DateTime(timezone=True))
    user_agent: Mapped[str | None] = mapped_column(Text)
    ip: Mapped[str | None] = mapped_column(Text)


class AuthToken(Base):
    """A single-use emailed token (verify_email, reset_password, magic_link), stored hashed."""

    __tablename__ = "auth_tokens"

    id: Mapped[uuid.UUID] = mapped_column(primary_key=True, default=uuid.uuid4)
    purpose: Mapped[str] = mapped_column(Text)
    token_hash: Mapped[str] = mapped_column(String(64), unique=True)
    user_id: Mapped[uuid.UUID | None] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"))
    email: Mapped[str] = mapped_column(Text)
    expires_at: Mapped[datetime] = mapped_column(DateTime(timezone=True))
    used_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())


class Invitation(Base):
    """A single-use invitation to join as a member; only the token's SHA-256 hash is stored."""

    __tablename__ = "invitations"

    id: Mapped[uuid.UUID] = mapped_column(primary_key=True, default=uuid.uuid4)
    email: Mapped[str] = mapped_column(Text)
    token_hash: Mapped[str] = mapped_column(Text, unique=True)
    invited_by: Mapped[uuid.UUID | None] = mapped_column(
        ForeignKey("users.id", ondelete="SET NULL"), nullable=True
    )
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
    expires_at: Mapped[datetime] = mapped_column(DateTime(timezone=True))
    accepted_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    revoked_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)


def make_engine(database_url: str, *, serverless: bool = False) -> Engine:
    if serverless:
        # Behind a transaction-mode pooler: no pool of our own, no prepared statements.
        return create_engine(
            database_url, poolclass=NullPool, connect_args={"prepare_threshold": None}
        )
    return create_engine(database_url, pool_pre_ping=True)


def make_session_factory(engine: Engine) -> sessionmaker[Session]:
    return sessionmaker(bind=engine, expire_on_commit=False)


def get_session(request: Request) -> Iterator[Session]:
    factory: sessionmaker[Session] = request.app.state.session_factory
    with factory() as session:
        yield session
